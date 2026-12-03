import * as THREE from "three";
import type { TipoPegada } from "@/lib/motions/montagem";

/**
 * Solver de pegada: gira antebraço e mão para que a mão envolva um cabo (barra, puxador...)
 * e curva os dedos conforme o raio do cabo.
 *
 * Convenções do esqueleto `atleta.glb`, medidas na pose de repouso (pose em T):
 * - o antebraço aponta pelo eixo +y local da mão (do punho para os dedos);
 * - a linha dos nós dos dedos é a reta `index_01` → `pinky_01` (posições locais na mão);
 * - a normal da palma (para onde a palma está voltada) é perpendicular ao antebraço e à linha
 *   dos nós, do lado em que fica a base do polegar (`thumb_01`). Na pose em T o polegar fica
 *   abaixo da mão, então a palma olha para baixo: +x local em `hand_l` e −x local em `hand_r`;
 * - a flexão dos dedos é uma rotação em torno do eixo x local de cada falange (paralelo à linha
 *   dos nós): ângulo positivo leva a ponta do dedo para o lado da palma, nos dois lados.
 */

const GRAU = Math.PI / 180;
const DEDOS = ["index", "middle", "ring", "pinky"] as const;
const FALANGES = ["01", "02", "03"] as const;
/** Pronada/supinada com |eixo · lateral| abaixo disto (cabo a mais de ~75° da lateral) viram neutra. */
const CABO_FRONTAL = 0.25;
/** Neutra com |eixo · lateral| acima disto (cabo a menos de ~14° da lateral) vira pronada. */
const CABO_LATERAL = 0.97;

/** Graus de flexão aplicados a cada falange para envolver um cabo de raio `raio` (m). */
export function curvaturaDedos(raio: number): number {
  return THREE.MathUtils.clamp(70 - (raio - 0.014) * 1500, 35, 85);
}

/** Rotação local de repouso de cada osso, registrada na primeira vez que o solver o vê. */
const repousoLocal = new WeakMap<THREE.Object3D, THREE.Quaternion>();
function repousoEmCache(osso: THREE.Object3D): THREE.Quaternion {
  let q = repousoLocal.get(osso);
  if (!q) {
    q = osso.quaternion.clone();
    repousoLocal.set(osso, q);
  }
  return q;
}

function exigir(personagem: THREE.Object3D, nome: string): THREE.Object3D {
  const o = personagem.getObjectByName(nome);
  if (!o) throw new Error(`Osso ausente: ${nome}`);
  return o;
}

/** Define a rotação de mundo de um osso (os filhos acompanham pela hierarquia). */
function girarMundo(osso: THREE.Object3D, mundo: THREE.Quaternion) {
  osso.parent!.updateWorldMatrix(true, false);
  const pai = osso.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
  osso.quaternion.copy(pai).multiply(mundo);
  osso.updateWorldMatrix(false, true);
}

/** Projeta `v` no plano perpendicular a `eixo` (unitário) e normaliza; false se degenerado. */
function perpendicularizar(v: THREE.Vector3, eixo: THREE.Vector3): boolean {
  v.addScaledVector(eixo, -v.dot(eixo));
  if (v.lengthSq() < 1e-8) return false;
  v.normalize();
  return true;
}

/**
 * Direção lateral do lado `lado` (mundo): para a esquerda do corpo na mão esquerda e para a
 * direita na direita. A esquerda do corpo é `referencia × frente`; se as duas forem paralelas
 * (entrada degenerada), usa outra perpendicular qualquer a `referencia`.
 */
function lateralDoLado(
  lado: "l" | "r",
  referencia: THREE.Vector3,
  frente: THREE.Vector3,
): THREE.Vector3 {
  const lateral = new THREE.Vector3();
  for (const candidata of [frente, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)]) {
    lateral.crossVectors(referencia, candidata);
    if (lateral.lengthSq() > 1e-8) break;
  }
  return lateral.normalize().multiplyScalar(lado === "l" ? 1 : -1);
}

/**
 * Aplica a pegada da mão `lado` num cabo de eixo `eixo` (mundo, unitário).
 *
 * Mantém a direção do antebraço (vinda da IK) e escolhe a orientação da mão em que a linha dos
 * nós fica paralela a `eixo` e os dedos seguem o antebraço o máximo possível. Das duas soluções
 * (nós em +eixo ou −eixo), a escolha não depende do quadro anterior nem da direção do antebraço,
 * o que a mantém contínua para qualquer direção do antebraço (exceto antebraço paralelo ao cabo):
 * - pronada: o mínimo fica do lado de fora (lateral) do corpo; com o antebraço para a frente a
 *   palma olha para baixo, para cima (barra fixa) olha para a frente, para baixo olha para trás;
 * - supinada: o mínimo fica do lado de dentro (medial), com as palmas no sentido oposto;
 * - neutra: a palma olha para a linha média do corpo. Exige cabo não lateral (por exemplo,
 *   frente-trás ou vertical); com cabo lateral cai na regra da pronada.
 * Pronada e supinada exigem cabo não perpendicular à lateral; com cabo quase frente-trás ou
 * vertical caem na regra da neutra.
 *
 * A torção em torno do antebraço se divide meio a meio entre `lowerarm_<lado>` e `hand_<lado>`.
 * Depois curva os dedos com `curvaturaDedos(raio)` e leva o polegar para o lado oposto do cabo.
 *
 * `referencia` é o "para cima" do corpo e `frente` (padrão +z) a frente do corpo, ambos no mundo.
 * `repouso(osso)` devolve a rotação local de repouso de `hand_<lado>`, das falanges e de
 * `thumb_01_<lado>`; o chamador deve passá-la (por exemplo, a cópia feita ao carregar o modelo).
 * Sem ela, a primeira chamada registra a rotação local que cada osso tiver nesse momento, que
 * portanto precisa ser a de repouso.
 */
export function aplicarPegada(e: {
  personagem: THREE.Object3D;
  lado: "l" | "r";
  eixo: THREE.Vector3;
  tipo: TipoPegada;
  raio: number;
  referencia: THREE.Vector3;
  frente?: THREE.Vector3;
  repouso?: (osso: THREE.Object3D) => THREE.Quaternion;
}): void {
  const { personagem, lado, tipo, raio } = e;
  const repouso = e.repouso ?? repousoEmCache;
  const eixo = e.eixo.clone().normalize();
  const referencia = e.referencia.clone().normalize();
  const frente = (e.frente ?? new THREE.Vector3(0, 0, 1)).clone().normalize();

  const antebraco = exigir(personagem, `lowerarm_${lado}`);
  const mao = exigir(personagem, `hand_${lado}`);
  const indicador = exigir(personagem, `index_01_${lado}`);
  const minimo = exigir(personagem, `pinky_01_${lado}`);
  const polegar = personagem.getObjectByName(`thumb_01_${lado}`);

  // Base local da mão: nós (k), dedos/antebraço (d) e palma (n), com n = sinalPalma · (k × d).
  const kL = minimo.position.clone().sub(indicador.position).normalize();
  const dL = new THREE.Vector3(0, 1, 0);
  perpendicularizar(dL, kL);
  const nL = new THREE.Vector3().crossVectors(kL, dL);
  const sinalPalma = polegar && polegar.position.dot(nL) < 0 ? -1 : 1;
  const baseLocal = new THREE.Matrix4().makeBasis(kL, dL, nL);

  // Direção do antebraço no mundo.
  antebraco.updateWorldMatrix(true, true);
  const pCotovelo = antebraco.getWorldPosition(new THREE.Vector3());
  const f = mao.getWorldPosition(new THREE.Vector3()).sub(pCotovelo).normalize();

  // Dedos: o mais próximo possível do antebraço, perpendiculares ao cabo.
  const d = f.clone();
  if (!perpendicularizar(d, eixo)) {
    for (const alternativa of [frente, referencia, new THREE.Vector3(1, 0, 0)]) {
      d.copy(alternativa);
      if (perpendicularizar(d, eixo)) break;
    }
  }
  const lateral = lateralDoLado(lado, referencia, frente);
  const cosLateral = eixo.dot(lateral);
  const regra =
    tipo === "neutra"
      ? Math.abs(cosLateral) > CABO_LATERAL
        ? "pronada"
        : "neutra"
      : Math.abs(cosLateral) < CABO_FRONTAL
        ? "neutra"
        : tipo;
  const k = eixo.clone();
  const n = new THREE.Vector3().crossVectors(k, d);
  if (regra === "neutra") {
    // Palma (sinalPalma · n) voltada para a linha média do corpo, isto é, para −lateral.
    if (n.dot(lateral) * sinalPalma > 0) {
      k.negate();
      n.negate();
    }
  } else if (cosLateral * (regra === "pronada" ? 1 : -1) < 0) {
    k.negate();
    n.negate();
  }
  const baseMundo = new THREE.Matrix4().makeBasis(k, d, n);
  const qMaoAlvo = new THREE.Quaternion().setFromRotationMatrix(
    baseMundo.multiply(baseLocal.transpose()),
  );

  // Torção necessária em relação à mão em repouso sobre o antebraço atual, dividida ao meio.
  const qAntebraco = antebraco.getWorldQuaternion(new THREE.Quaternion());
  const qMaoRepouso = qAntebraco.clone().multiply(repouso(mao));
  const delta = qMaoAlvo.clone().multiply(qMaoRepouso.invert());
  const projecao = f.dot(new THREE.Vector3(delta.x, delta.y, delta.z));
  if (projecao * projecao + delta.w * delta.w > 1e-12) {
    // Ângulo da torção levado a uma janela de 360° centrada na torção típica da pegada, no
    // sentido anatômico: supinar gira em −f na mão esquerda e em +f na direita. Assim a solução
    // não depende do quadro anterior e só "vira" com o antebraço apontando para trás, onde a
    // pegada pediria 180° de rotação além da típica.
    const sentidoSupinacao = lado === "l" ? -1 : 1;
    const centro =
      sentidoSupinacao * (regra === "supinada" ? Math.PI : regra === "neutra" ? Math.PI / 2 : 0);
    let angulo = 2 * Math.atan2(projecao, delta.w);
    angulo = centro + THREE.MathUtils.euclideanModulo(angulo - centro + Math.PI, 2 * Math.PI);
    angulo -= Math.PI;
    const meia = new THREE.Quaternion().setFromAxisAngle(f, angulo / 2);
    girarMundo(antebraco, meia.multiply(qAntebraco));
  }
  girarMundo(mao, qMaoAlvo);

  // Dedos: flexão em torno do eixo x local de cada falange.
  const flexao = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    curvaturaDedos(raio) * GRAU,
  );
  for (const dedo of DEDOS)
    for (const falange of FALANGES) {
      const o = personagem.getObjectByName(`${dedo}_${falange}_${lado}`);
      if (o) o.quaternion.copy(repouso(o)).multiply(flexao);
    }

  // Polegar: aponta para o lado de fora do cabo, oposto à palma, cruzando na direção dos dedos.
  const pontaPolegar = personagem.getObjectByName(`thumb_03_${lado}`);
  if (polegar && pontaPolegar) {
    polegar.quaternion.copy(repouso(polegar));
    const palmaL = nL.clone().multiplyScalar(sinalPalma);
    const centroCabo = dL
      .clone()
      .multiplyScalar(0.085)
      .addScaledVector(palmaL, raio + 0.02);
    const alvoLocal = centroCabo.addScaledVector(palmaL, raio).addScaledVector(kL, 0.015);
    mao.updateWorldMatrix(true, true);
    const alvo = mao.localToWorld(alvoLocal);
    const base = polegar.getWorldPosition(new THREE.Vector3());
    const atual = pontaPolegar.getWorldPosition(new THREE.Vector3()).sub(base);
    const desejado = alvo.sub(base);
    if (atual.lengthSq() > 1e-12 && desejado.lengthSq() > 1e-12) {
      const giro = new THREE.Quaternion().setFromUnitVectors(
        atual.normalize(),
        desejado.normalize(),
      );
      girarMundo(polegar, giro.multiply(polegar.getWorldQuaternion(new THREE.Quaternion())));
    }
  }
  mao.updateWorldMatrix(false, true);
}
