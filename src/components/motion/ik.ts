import * as THREE from "three";

/** Folga mínima (m) para não esticar nem dobrar a cadeia até a singularidade. */
const EPSILON = 1e-4;

const pRaiz = new THREE.Vector3();
const pMeio = new THREE.Vector3();
const pPonta = new THREE.Vector3();
const direcao = new THREE.Vector3();
const perpendicular = new THREE.Vector3();
const junta = new THREE.Vector3();
const atual = new THREE.Vector3();
const desejado = new THREE.Vector3();
const qDelta = new THREE.Quaternion();
const qMundo = new THREE.Quaternion();
const qPai = new THREE.Quaternion();
const EIXO_Z = new THREE.Vector3(0, 0, 1);
const EIXO_X = new THREE.Vector3(1, 0, 0);
const EIXO_Y = new THREE.Vector3(0, 1, 0);

/** Gira `osso` (rotação de mundo) para que o filho `filho` aponte para `alvo`, atualizando os descendentes. */
function mirar(osso: THREE.Bone, filho: THREE.Bone, alvo: THREE.Vector3) {
  osso.updateWorldMatrix(true, true);
  osso.getWorldPosition(pRaiz);
  filho.getWorldPosition(atual).sub(pRaiz);
  desejado.copy(alvo).sub(pRaiz);
  if (atual.lengthSq() < 1e-12 || desejado.lengthSq() < 1e-12) return;
  qDelta.setFromUnitVectors(atual.normalize(), desejado.normalize());
  osso.getWorldQuaternion(qMundo);
  qMundo.premultiply(qDelta);
  if (osso.parent) {
    osso.parent.getWorldQuaternion(qPai).invert();
    osso.quaternion.copy(qPai).multiply(qMundo);
  } else {
    osso.quaternion.copy(qMundo);
  }
  osso.updateWorldMatrix(false, true);
}

/** Projeta `v` no plano perpendicular a `eixo` (unitário); devolve false se o resultado for degenerado. */
function projetarPerpendicular(v: THREE.Vector3, eixo: THREE.Vector3): boolean {
  v.addScaledVector(eixo, -v.dot(eixo));
  return v.lengthSq() >= 1e-8;
}

/**
 * IK de dois ossos: gira `raiz` e `meio` para levar `ponta` a `alvo` (mundo).
 * `polo` é um ponto de mundo do lado para onde o cotovelo/joelho se dobra.
 * Não mexe na rotação local de `ponta`. Devolve a distância residual (m) entre `ponta` e `alvo`.
 */
export function resolverMembro(e: {
  raiz: THREE.Bone;
  meio: THREE.Bone;
  ponta: THREE.Bone;
  alvo: THREE.Vector3;
  polo: THREE.Vector3;
}): number {
  const { raiz, meio, ponta, alvo, polo } = e;

  raiz.updateWorldMatrix(true, true);
  raiz.getWorldPosition(pRaiz);
  meio.getWorldPosition(pMeio);
  ponta.getWorldPosition(pPonta);
  const a = pRaiz.distanceTo(pMeio);
  const b = pMeio.distanceTo(pPonta);

  // eixo raiz -> alvo (se degenerado, mantém a direção atual da cadeia)
  direcao.copy(alvo).sub(pRaiz);
  if (direcao.lengthSq() < 1e-12) direcao.copy(pPonta).sub(pRaiz);
  if (direcao.lengthSq() < 1e-12) direcao.copy(EIXO_Y);
  const distanciaReal = direcao.length();
  direcao.normalize();

  const distancia = THREE.MathUtils.clamp(
    distanciaReal,
    Math.abs(a - b) + EPSILON,
    a + b - EPSILON,
  );

  // lei dos cossenos: posição da junta do meio
  const ao = (a * a - b * b + distancia * distancia) / (2 * distancia);
  const altura = Math.sqrt(Math.max(0, a * a - ao * ao));

  perpendicular.copy(polo).sub(pRaiz);
  if (!projetarPerpendicular(perpendicular, direcao)) {
    for (const eixo of [EIXO_Z, EIXO_X, EIXO_Y]) {
      perpendicular.copy(eixo);
      if (projetarPerpendicular(perpendicular, direcao)) break;
    }
  }
  perpendicular.normalize();

  junta.copy(pRaiz).addScaledVector(direcao, ao).addScaledVector(perpendicular, altura);

  mirar(raiz, meio, junta);
  mirar(meio, ponta, alvo);

  ponta.updateWorldMatrix(true, false);
  return ponta.getWorldPosition(pPonta).distanceTo(alvo);
}
