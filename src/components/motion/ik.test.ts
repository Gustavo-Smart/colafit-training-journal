import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { resolverMembro } from "./ik";

const COMPRIMENTO_A = 0.25;
const COMPRIMENTO_B = 0.24;

/** Cadeia sintética ao longo de +y; a raiz é filha de um grupo girado 30° em z. */
function criarCadeia() {
  const grupo = new THREE.Group();
  grupo.position.set(0.1, 0.5, -0.2);
  grupo.rotation.z = THREE.MathUtils.degToRad(30);
  const raiz = new THREE.Bone();
  const meio = new THREE.Bone();
  const ponta = new THREE.Bone();
  meio.position.set(0, COMPRIMENTO_A, 0);
  ponta.position.set(0, COMPRIMENTO_B, 0);
  grupo.add(raiz);
  raiz.add(meio);
  meio.add(ponta);
  grupo.updateMatrixWorld(true);
  return { grupo, raiz, meio, ponta };
}

const mundo = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

function semNaN(...ossos: THREE.Bone[]) {
  for (const o of ossos) {
    for (const v of [...o.position.toArray(), ...o.quaternion.toArray()]) {
      expect(Number.isNaN(v)).toBe(false);
    }
    for (const v of mundo(o).toArray()) expect(Number.isNaN(v)).toBe(false);
  }
}

describe("resolverMembro", () => {
  it("leva a ponta a um alvo alcançável com resíduo zero", () => {
    const { raiz, meio, ponta } = criarCadeia();
    const alvo = mundo(raiz).add(new THREE.Vector3(0.3, 0.2, 0.15));
    const polo = mundo(raiz).add(new THREE.Vector3(0, 0, 1));

    const residuo = resolverMembro({ raiz, meio, ponta, alvo, polo });

    expect(residuo).toBeLessThan(1e-4);
    expect(mundo(ponta).distanceTo(alvo)).toBeLessThan(1e-4);
    // os comprimentos dos segmentos são preservados
    expect(mundo(meio).distanceTo(mundo(raiz))).toBeCloseTo(COMPRIMENTO_A, 5);
    expect(mundo(ponta).distanceTo(mundo(meio))).toBeCloseTo(COMPRIMENTO_B, 5);
  });

  it("dobra a articulação do meio para o lado do polo (+z e depois -z)", () => {
    for (const lado of [1, -1]) {
      const { raiz, meio, ponta } = criarCadeia();
      const origem = mundo(raiz);
      const alvo = origem.clone().add(new THREE.Vector3(0.3, 0.2, 0.15));
      const polo = origem.clone().add(new THREE.Vector3(0, 0, lado));

      resolverMembro({ raiz, meio, ponta, alvo, polo });

      const deslocMeio = mundo(meio).sub(origem);
      expect(deslocMeio.dot(polo.clone().sub(origem))).toBeGreaterThan(0);
      expect(mundo(ponta).distanceTo(alvo)).toBeLessThan(1e-4);
    }
  });

  it("estende a cadeia em direção a um alvo inalcançável e devolve o resíduo", () => {
    const { raiz, meio, ponta } = criarCadeia();
    const origem = mundo(raiz);
    const direcao = new THREE.Vector3(1, 1, 0.5).normalize();
    const alvo = origem.clone().addScaledVector(direcao, 1.0);
    const polo = origem.clone().add(new THREE.Vector3(0, 0, 1));

    const residuo = resolverMembro({ raiz, meio, ponta, alvo, polo });

    expect(residuo).toBeCloseTo(1.0 - (COMPRIMENTO_A + COMPRIMENTO_B), 3);
    // o resíduo corresponde à posição real da ponta
    expect(mundo(ponta).distanceTo(alvo)).toBeCloseTo(residuo, 6);
    // cadeia totalmente estendida e apontando para o alvo
    const alcance = mundo(ponta).sub(origem);
    expect(alcance.length()).toBeCloseTo(COMPRIMENTO_A + COMPRIMENTO_B, 3);
    expect(alcance.normalize().dot(direcao)).toBeGreaterThan(0.9999);
    semNaN(raiz, meio, ponta);
  });

  it("não produz NaN quando o alvo está exatamente na raiz", () => {
    const { raiz, meio, ponta } = criarCadeia();
    const alvo = mundo(raiz);
    const polo = alvo.clone().add(new THREE.Vector3(0, 0, 1));

    const residuo = resolverMembro({ raiz, meio, ponta, alvo, polo });

    expect(Number.isNaN(residuo)).toBe(false);
    expect(residuo).toBeLessThanOrEqual(Math.abs(COMPRIMENTO_A - COMPRIMENTO_B) + 1e-3);
    semNaN(raiz, meio, ponta);
  });

  it("não altera a rotação local da ponta", () => {
    const { raiz, meio, ponta } = criarCadeia();
    const antes = ponta.quaternion.clone();
    const alvo = mundo(raiz).add(new THREE.Vector3(0.3, 0.2, 0.15));

    resolverMembro({ raiz, meio, ponta, alvo, polo: mundo(raiz).add(new THREE.Vector3(0, 0, 1)) });

    expect(ponta.quaternion.angleTo(antes)).toBe(0);
  });
});
