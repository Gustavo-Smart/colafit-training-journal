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
/** Abaixo deste ângulo (graus) entre antebraço e ±referência, a palma se orienta só por `frente`. */
const VERTICAL_TOTAL = 30;
/** Acima deste ângulo a palma se orienta só por `referencia`; entre os dois há transição suave. */
const VERTICAL_NENHUM = 45;

/** Graus de flexão aplicados a cada falange para envolver um cabo de raio `raio` (m). */
export function curvaturaDedos(raio: number): number {
  return THREE.MathUtils.clamp(70 - (raio - 0.014) * 1500, 35, 85);
}

/** Rotação local de repouso de cada osso, registrada na primeira vez que o solver o vê. */
const repousoLocal = new WeakMap<THREE.Object3D, THREE.Quaternion>();
function repouso(osso: THREE.Object3D): THREE.Quaternion {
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
 * Para onde a palma deve apontar (mundo), dado o tipo de pegada e a direção do antebraço `f`.
 *
 * Pronada = palma para baixo (−referência), supinada = para cima (+referência), neutra = palmas
 * voltadas para a linha média do corpo. Com o antebraço quase paralelo a ±referência a palma fica
 * quase perpendicular a ela e o sinal de `palma · referencia` deixa de decidir algo; então a
 * referência passa a ser `frente`, com o sinal que continua a pegada sem inversão: na pronada a
 * palma olha para a frente com o antebraço para cima (barra fixa) e para trás com ele para baixo
 * (levantamento terra); na supinada, o contrário. Entre 30° e 45° da vertical as duas
 * referências se misturam suavemente.
 */
function direcaoDaPalma(
  tipo: TipoPegada,
  lado: "l" | "r",
  f: THREE.Vector3,
  referencia: THREE.Vector3,
  frente: THREE.Vector3,
): THREE.Vector3 {
  if (tipo === "neutra") {
    // ref × frente aponta para a esquerda do corpo; a palma esquerda olha para a direita.
    const esquerda = new THREE.Vector3().crossVectors(referencia, frente).normalize();
    return esquerda.multiplyScalar(lado === "l" ? -1 : 1);
  }
  const sinal = tipo === "pronada" ? 1 : -1;
  const base = referencia.clone().multiplyScalar(-sinal);
  const cosVertical = f.dot(referencia);
  const anguloVertical = Math.acos(Math.min(1, Math.abs(cosVertical))) / GRAU;
  const peso = 1 - THREE.MathUtils.smoothstep(anguloVertical, VERTICAL_TOTAL, VERTICAL_NENHUM);
  if (peso <= 0) return base;
  const viaFrente = frente.clone().multiplyScalar(sinal * (cosVertical >= 0 ? 1 : -1));
  return base
    .multiplyScalar(1 - peso)
    .addScaledVector(viaFrente, peso)
    .normalize();
}

/**
 * Aplica a pegada da mão `lado` num cabo de eixo `eixo` (mundo, unitário).
 *
 * Mantém a direção do antebraço (vinda da IK) e escolhe a orientação da mão em que a linha dos
 * nós fica paralela a `eixo`, os dedos seguem o antebraço o máximo possível e a palma aponta
 * conforme `tipo` (ver `direcaoDaPalma`). Das duas soluções (nós em +eixo ou −eixo) fica a que
 * satisfaz o sinal da palma; a escolha não depende do quadro anterior. A torção em torno do
 * antebraço se divide meio a meio entre `lowerarm_<lado>` e `hand_<lado>`. Depois curva os dedos
 * com `curvaturaDedos(raio)` e leva o polegar para o lado oposto do cabo.
 *
 * `referencia` é o "para cima" do corpo e `frente` (padrão +z) a frente do corpo, ambos no mundo.
 * A primeira chamada registra a rotação local de repouso dos ossos da mão e dos dedos.
 */
export function aplicarPegada(e: {
  personagem: THREE.Object3D;
  lado: "l" | "r";
  eixo: THREE.Vector3;
  tipo: TipoPegada;
  raio: number;
  referencia: THREE.Vector3;
  frente?: THREE.Vector3;
}): void {
  const { personagem, lado, tipo, raio } = e;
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
  const palmaDesejada = direcaoDaPalma(tipo, lado, f, referencia, frente);
  const k = eixo.clone();
  const n = new THREE.Vector3().crossVectors(k, d);
  if (n.dot(palmaDesejada) * sinalPalma < 0) {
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
  const torcao = new THREE.Quaternion(f.x * projecao, f.y * projecao, f.z * projecao, delta.w);
  if (torcao.lengthSq() > 1e-12) {
    torcao.normalize();
    if (torcao.w < 0) torcao.set(-torcao.x, -torcao.y, -torcao.z, -torcao.w);
    const meia = new THREE.Quaternion().slerp(torcao, 0.5);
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
