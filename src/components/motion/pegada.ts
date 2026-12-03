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

/** Projeta `v` no plano perpendicular a `eixo` (unitário) e normaliza; false se degenerado. */
function perpendicularizar(v: THREE.Vector3, eixo: THREE.Vector3): boolean {
  v.addScaledVector(eixo, -v.dot(eixo));
  if (v.lengthSq() < 1e-8) return false;
  v.normalize();
  return true;
}

/** Ossos e base local da mão de um lado, resolvidos uma vez por personagem (`ossosDaPegada`). */
interface OssosPegada {
  antebraco: THREE.Object3D;
  mao: THREE.Object3D;
  polegar: THREE.Object3D | undefined;
  pontaPolegar: THREE.Object3D | undefined;
  falanges: THREE.Object3D[];
  /** Base local da mão: nós (kL), dedos/antebraço (dL) e nL = kL × dL; a palma é sinalPalma · nL. */
  kL: THREE.Vector3;
  dL: THREE.Vector3;
  nL: THREE.Vector3;
  sinalPalma: number;
  /** Inversa (transposta) da base local [kL dL nL]. */
  baseLocalInversa: THREE.Matrix4;
}

/**
 * Ossos da pegada por personagem e lado, buscados na árvore só na primeira chamada. As posições
 * locais de `index_01`, `pinky_01` e `thumb_01`, que definem a base da mão, não mudam com a pose,
 * então a base também fica em cache.
 */
const ossosEmCache = new WeakMap<THREE.Object3D, Partial<Record<"l" | "r", OssosPegada>>>();

function ossosDaPegada(personagem: THREE.Object3D, lado: "l" | "r"): OssosPegada {
  let porLado = ossosEmCache.get(personagem);
  if (!porLado) {
    porLado = {};
    ossosEmCache.set(personagem, porLado);
  }
  const existente = porLado[lado];
  if (existente) return existente;

  const antebraco = exigir(personagem, `lowerarm_${lado}`);
  const mao = exigir(personagem, `hand_${lado}`);
  const indicador = exigir(personagem, `index_01_${lado}`);
  const minimo = exigir(personagem, `pinky_01_${lado}`);
  const polegar = personagem.getObjectByName(`thumb_01_${lado}`);
  const kL = minimo.position.clone().sub(indicador.position).normalize();
  const dL = new THREE.Vector3(0, 1, 0);
  perpendicularizar(dL, kL);
  const nL = new THREE.Vector3().crossVectors(kL, dL);
  const falanges: THREE.Object3D[] = [];
  for (const dedo of DEDOS)
    for (const falange of FALANGES) {
      const o = personagem.getObjectByName(`${dedo}_${falange}_${lado}`);
      if (o) falanges.push(o);
    }
  const ossos: OssosPegada = {
    antebraco,
    mao,
    polegar,
    pontaPolegar: personagem.getObjectByName(`thumb_03_${lado}`),
    falanges,
    kL,
    dL,
    nL,
    sinalPalma: polegar && polegar.position.dot(nL) < 0 ? -1 : 1,
    baseLocalInversa: new THREE.Matrix4().makeBasis(kL, dL, nL).transpose(),
  };
  porLado[lado] = ossos;
  return ossos;
}

// Rascunhos reaproveitados entre chamadas: o solver é síncrono e não reentrante.
const _eixo = new THREE.Vector3();
const _referencia = new THREE.Vector3();
const _frente = new THREE.Vector3();
const _f = new THREE.Vector3();
const _d = new THREE.Vector3();
const _k = new THREE.Vector3();
const _n = new THREE.Vector3();
const _lateral = new THREE.Vector3();
const _pCotovelo = new THREE.Vector3();
const _palmaL = new THREE.Vector3();
const _alvo = new THREE.Vector3();
const _base = new THREE.Vector3();
const _atual = new THREE.Vector3();
const _desejado = new THREE.Vector3();
const _lixoPosicao = new THREE.Vector3();
const _lixoEscala = new THREE.Vector3();
const _baseMundo = new THREE.Matrix4();
const _qMaoAlvo = new THREE.Quaternion();
const _qAntebraco = new THREE.Quaternion();
const _qMaoRepouso = new THREE.Quaternion();
const _delta = new THREE.Quaternion();
const _meia = new THREE.Quaternion();
const _flexao = new THREE.Quaternion();
const _giro = new THREE.Quaternion();
const _qPai = new THREE.Quaternion();
const _qPolegar = new THREE.Quaternion();
const EIXO_X = new THREE.Vector3(1, 0, 0);
const EIXO_Z = new THREE.Vector3(0, 0, 1);

/** Rotação de mundo lida da `matrixWorld`, que o chamador garante estar atualizada. */
function rotacaoMundo(o: THREE.Object3D, saida: THREE.Quaternion): THREE.Quaternion {
  o.matrixWorld.decompose(_lixoPosicao, saida, _lixoEscala);
  return saida;
}

/**
 * Define a rotação de mundo de um osso. Exige a `matrixWorld` do pai atualizada; atualiza a do
 * osso e, com `filhos`, a dos descendentes.
 */
function girarMundo(osso: THREE.Object3D, mundo: THREE.Quaternion, filhos: boolean) {
  rotacaoMundo(osso.parent!, _qPai).invert();
  osso.quaternion.copy(_qPai).multiply(mundo);
  osso.updateWorldMatrix(false, filhos);
}

/**
 * Direção lateral do lado `lado` (mundo), escrita em `saida`: para a esquerda do corpo na mão
 * esquerda e para a direita na direita. A esquerda do corpo é `referencia × frente`; se as duas
 * forem paralelas (entrada degenerada), usa outra perpendicular qualquer a `referencia`.
 */
function lateralDoLado(
  lado: "l" | "r",
  referencia: THREE.Vector3,
  frente: THREE.Vector3,
  saida: THREE.Vector3,
): THREE.Vector3 {
  if (saida.crossVectors(referencia, frente).lengthSq() <= 1e-8)
    if (saida.crossVectors(referencia, EIXO_Z).lengthSq() <= 1e-8)
      saida.crossVectors(referencia, EIXO_X);
  return saida.normalize().multiplyScalar(lado === "l" ? 1 : -1);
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
 * Com `torcerAntebraco` (padrão), a torção em torno do antebraço se divide meio a meio entre
 * `lowerarm_<lado>` e `hand_<lado>`. A torção é medida em relação à orientação ATUAL do
 * antebraço, então chamar de novo dá ao antebraço metade do que sobrou: quem itera (IK + pegada)
 * deve passar `torcerAntebraco: false` dentro do laço, quando só a mão gira até a mesma
 * orientação de mundo, e chamar uma vez com `true` no fim. Girar o antebraço em torno do eixo
 * cotovelo → punho não move o punho, então a palma fica onde estava.
 * Depois curva os dedos com `curvaturaDedos(raio)` e leva o polegar para o lado oposto do cabo.
 *
 * `referencia` é o "para cima" do corpo e `frente` (padrão +z) a frente do corpo, ambos no mundo.
 * `repouso(osso)` devolve a rotação local de repouso de `hand_<lado>`, das falanges e de
 * `thumb_01_<lado>`; o chamador deve passá-la (por exemplo, a cópia feita ao carregar o modelo).
 * Sem ela, a primeira chamada registra a rotação local que cada osso tiver nesse momento, que
 * portanto precisa ser a de repouso.
 *
 * Os ossos são buscados na árvore uma vez por personagem e lado (cache); as matrizes de mundo da
 * cadeia até o antebraço são atualizadas aqui, e as de antebraço, mão e dedos saem atualizadas.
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
  torcerAntebraco?: boolean;
}): void {
  const { lado, tipo, raio } = e;
  const repouso = e.repouso ?? repousoEmCache;
  const eixo = _eixo.copy(e.eixo).normalize();
  const referencia = _referencia.copy(e.referencia).normalize();
  const frente = _frente.copy(e.frente ?? EIXO_Z).normalize();
  const ossos = ossosDaPegada(e.personagem, lado);
  const { antebraco, mao, polegar, pontaPolegar, kL, dL, nL, sinalPalma } = ossos;

  // Direção do antebraço no mundo (a cadeia até o antebraço é atualizada uma vez só).
  antebraco.updateWorldMatrix(true, false);
  mao.updateWorldMatrix(false, false);
  const pCotovelo = _pCotovelo.setFromMatrixPosition(antebraco.matrixWorld);
  const f = _f.setFromMatrixPosition(mao.matrixWorld).sub(pCotovelo).normalize();

  // Dedos: o mais próximo possível do antebraço, perpendiculares ao cabo.
  const d = _d.copy(f);
  if (!perpendicularizar(d, eixo))
    if (!perpendicularizar(d.copy(frente), eixo))
      if (!perpendicularizar(d.copy(referencia), eixo)) perpendicularizar(d.copy(EIXO_X), eixo);
  const lateral = lateralDoLado(lado, referencia, frente, _lateral);
  const cosLateral = eixo.dot(lateral);
  const regra =
    tipo === "neutra"
      ? Math.abs(cosLateral) > CABO_LATERAL
        ? "pronada"
        : "neutra"
      : Math.abs(cosLateral) < CABO_FRONTAL
        ? "neutra"
        : tipo;
  const k = _k.copy(eixo);
  const n = _n.crossVectors(k, d);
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
  const qMaoAlvo = _qMaoAlvo.setFromRotationMatrix(
    _baseMundo.makeBasis(k, d, n).multiply(ossos.baseLocalInversa),
  );

  // Torção necessária em relação à mão em repouso sobre o antebraço atual, dividida ao meio.
  if (e.torcerAntebraco ?? true) {
    const qAntebraco = rotacaoMundo(antebraco, _qAntebraco);
    const qMaoRepouso = _qMaoRepouso.copy(qAntebraco).multiply(repouso(mao)).invert();
    const delta = _delta.copy(qMaoAlvo).multiply(qMaoRepouso);
    const projecao = f.x * delta.x + f.y * delta.y + f.z * delta.z;
    if (projecao * projecao + delta.w * delta.w > 1e-12) {
      // Ângulo da torção levado a uma janela de 360° centrada na torção típica da pegada, no
      // sentido anatômico: supinar gira em −f na mão esquerda e em +f na direita. Assim a
      // solução não depende do quadro anterior e só "vira" com o antebraço apontando para trás,
      // onde a pegada pediria 180° de rotação além da típica.
      const sentidoSupinacao = lado === "l" ? -1 : 1;
      const centro =
        sentidoSupinacao * (regra === "supinada" ? Math.PI : regra === "neutra" ? Math.PI / 2 : 0);
      let angulo = 2 * Math.atan2(projecao, delta.w);
      angulo = centro + THREE.MathUtils.euclideanModulo(angulo - centro + Math.PI, 2 * Math.PI);
      angulo -= Math.PI;
      const meia = _meia.setFromAxisAngle(f, angulo / 2);
      girarMundo(antebraco, meia.multiply(qAntebraco), false);
    }
  }
  girarMundo(mao, qMaoAlvo, false);

  // Dedos: flexão em torno do eixo x local de cada falange.
  _flexao.setFromAxisAngle(EIXO_X, curvaturaDedos(raio) * GRAU);
  for (const o of ossos.falanges) o.quaternion.copy(repouso(o)).multiply(_flexao);

  // Polegar: aponta para o lado de fora do cabo, oposto à palma, cruzando na direção dos dedos.
  if (polegar && pontaPolegar) {
    polegar.quaternion.copy(repouso(polegar));
    polegar.updateWorldMatrix(false, true);
    const palmaL = _palmaL.copy(nL).multiplyScalar(sinalPalma);
    // Centro do cabo a 8,5 cm do punho, afastado da palma; alvo do outro lado do cabo.
    const alvo = _alvo
      .copy(dL)
      .multiplyScalar(0.085)
      .addScaledVector(palmaL, 2 * raio + 0.02)
      .addScaledVector(kL, 0.015)
      .applyMatrix4(mao.matrixWorld);
    const base = _base.setFromMatrixPosition(polegar.matrixWorld);
    const atual = _atual.setFromMatrixPosition(pontaPolegar.matrixWorld).sub(base);
    const desejado = _desejado.copy(alvo).sub(base);
    if (atual.lengthSq() > 1e-12 && desejado.lengthSq() > 1e-12) {
      const giro = _giro.setFromUnitVectors(atual.normalize(), desejado.normalize());
      girarMundo(polegar, giro.multiply(rotacaoMundo(polegar, _qPolegar)), false);
    }
  }
  mao.updateWorldMatrix(false, true);
}
