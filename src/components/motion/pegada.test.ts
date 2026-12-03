import { readFile } from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import type { TipoPegada } from "@/lib/motions/montagem";
import { aplicarPegada, curvaturaDedos } from "./pegada";

const GRAU = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const LADOS = ["l", "r"] as const;

let bytes: ArrayBuffer;
beforeAll(async () => {
  const buffer = await readFile(path.resolve("public/motions/atleta.glb"));
  bytes = new ArrayBuffer(buffer.byteLength);
  new Uint8Array(bytes).set(buffer);
});

async function carregar() {
  const cena = (await new GLTFLoader().parseAsync(bytes.slice(0), "")).scene;
  cena.updateMatrixWorld(true);
  const osso = (nome: string) => {
    const o = cena.getObjectByName(nome);
    if (!o) throw new Error(`Osso ausente: ${nome}`);
    return o;
  };
  const repouso = new Map<string, THREE.Quaternion>();
  cena.traverse((n) => repouso.set(n.name, n.quaternion.clone()));
  return { cena, osso, repouso };
}
type Atleta = Awaited<ReturnType<typeof carregar>>;

const mundo = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
const rotacaoMundo = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
const anguloEntre = (a: THREE.Vector3, b: THREE.Vector3) => a.angleTo(b) / GRAU;

/** Reinicia antebraço e mão e aponta o antebraço (cotovelo → punho) para `direcao` no mundo. */
function apontarAntebraco(a: Atleta, lado: "l" | "r", direcao: THREE.Vector3) {
  const antebraco = a.osso(`lowerarm_${lado}`);
  antebraco.quaternion.copy(a.repouso.get(antebraco.name)!);
  const mao = a.osso(`hand_${lado}`);
  mao.quaternion.copy(a.repouso.get(mao.name)!);
  a.cena.updateMatrixWorld(true);
  const atual = mundo(mao).sub(mundo(antebraco)).normalize();
  const giro = new THREE.Quaternion().setFromUnitVectors(atual, direcao.clone().normalize());
  const alvo = giro.multiply(rotacaoMundo(antebraco));
  const pai = rotacaoMundo(antebraco.parent!).invert();
  antebraco.quaternion.copy(pai).multiply(alvo);
  a.cena.updateMatrixWorld(true);
}

/**
 * Normal da palma no espaço local da mão, medida na pose de repouso: perpendicular ao antebraço
 * (+y local da mão) e à linha dos nós (index_01 → pinky_01), do lado da base do polegar.
 * Na pose em T do atleta o polegar fica abaixo da mão, então isto é "para onde a palma olha".
 */
function normalDaPalmaLocal(a: Atleta, lado: "l" | "r") {
  const nos = a
    .osso(`pinky_01_${lado}`)
    .position.clone()
    .sub(a.osso(`index_01_${lado}`).position);
  const n = new THREE.Vector3().crossVectors(nos, Y).normalize();
  if (n.dot(a.osso(`thumb_01_${lado}`).position) < 0) n.negate();
  return n;
}
function normalDaPalma(a: Atleta, lado: "l" | "r", local: THREE.Vector3) {
  a.cena.updateMatrixWorld(true);
  return local.clone().applyQuaternion(rotacaoMundo(a.osso(`hand_${lado}`)));
}
function linhaDosNos(a: Atleta, lado: "l" | "r") {
  a.cena.updateMatrixWorld(true);
  return mundo(a.osso(`pinky_01_${lado}`))
    .sub(mundo(a.osso(`index_01_${lado}`)))
    .normalize();
}

const CASOS: { tipo: TipoPegada; eixo: THREE.Vector3; antebraco: THREE.Vector3 }[] = [
  { tipo: "pronada", eixo: X, antebraco: Z },
  { tipo: "supinada", eixo: X, antebraco: Z },
  { tipo: "neutra", eixo: Z, antebraco: Y.clone().negate() },
];

describe("curvaturaDedos", () => {
  it("dá entre 60° e 80° para um cabo de barra comum", () => {
    expect(curvaturaDedos(0.014)).toBeGreaterThan(60);
    expect(curvaturaDedos(0.014)).toBeLessThan(80);
  });
  it("diminui conforme o cabo engrossa", () => {
    expect(curvaturaDedos(0.014)).toBeLessThan(curvaturaDedos(0.01));
    expect(curvaturaDedos(0.02)).toBeLessThan(curvaturaDedos(0.014));
    expect(curvaturaDedos(0.03)).toBeLessThan(curvaturaDedos(0.02));
  });
  it("fica sempre entre 35° e 85°", () => {
    for (const raio of [0.001, 0.2]) {
      expect(curvaturaDedos(raio)).toBeGreaterThanOrEqual(35);
      expect(curvaturaDedos(raio)).toBeLessThanOrEqual(85);
    }
  });
});

describe("aplicarPegada", () => {
  for (const lado of LADOS)
    for (const caso of CASOS)
      it(`${caso.tipo} (${lado}): nós paralelos ao cabo e palma no sentido certo`, async () => {
        const a = await carregar();
        const palmaLocal = normalDaPalmaLocal(a, lado);
        apontarAntebraco(a, lado, caso.antebraco);
        const cotovelo = mundo(a.osso(`lowerarm_${lado}`));
        const punho = mundo(a.osso(`hand_${lado}`));

        aplicarPegada({
          personagem: a.cena,
          lado,
          eixo: caso.eixo,
          tipo: caso.tipo,
          raio: 0.014,
          referencia: Y,
        });

        const nos = linhaDosNos(a, lado);
        expect(
          Math.min(anguloEntre(nos, caso.eixo), 180 - anguloEntre(nos, caso.eixo)),
        ).toBeLessThan(5);
        const palma = normalDaPalma(a, lado, palmaLocal).dot(Y);
        if (caso.tipo === "pronada") expect(palma).toBeLessThan(-0.7);
        if (caso.tipo === "supinada") expect(palma).toBeGreaterThan(0.7);
        if (caso.tipo === "neutra") expect(Math.abs(palma)).toBeLessThan(0.3);
        // O antebraço só gira em torno do próprio eixo: cotovelo e punho não saem do lugar.
        expect(mundo(a.osso(`lowerarm_${lado}`)).distanceTo(cotovelo)).toBeLessThan(1e-6);
        expect(mundo(a.osso(`hand_${lado}`)).distanceTo(punho)).toBeLessThan(1e-6);
      });

  it("divide a torção meio a meio entre antebraço e mão", async () => {
    const a = await carregar();
    apontarAntebraco(a, "l", Z);
    const antebraco = a.osso("lowerarm_l");
    const mao = a.osso("hand_l");
    const antes = rotacaoMundo(antebraco);
    aplicarPegada({
      personagem: a.cena,
      lado: "l",
      eixo: X,
      tipo: "supinada",
      raio: 0.014,
      referencia: Y,
    });
    a.cena.updateMatrixWorld(true);
    const depois = rotacaoMundo(antebraco);
    const giroAntebraco = antes.angleTo(depois) / GRAU;
    // Torção da mão sobre o antebraço: mudança da rotação local, vista no mundo, em torno de f.
    const f = mundo(mao).sub(mundo(antebraco)).normalize();
    const local = a.repouso.get(mao.name)!.clone().invert().premultiply(mao.quaternion);
    const delta = depois.clone().multiply(local).multiply(depois.clone().invert());
    const p = f.dot(new THREE.Vector3(delta.x, delta.y, delta.z));
    const torcaoMao = (2 * Math.atan2(Math.abs(p), Math.abs(delta.w))) / GRAU;
    expect(giroAntebraco).toBeGreaterThan(20);
    expect(Math.abs(torcaoMao - giroAntebraco)).toBeLessThan(2);
    // Sentido anatômico: da palma para baixo à palma para cima, o antebraço esquerdo supina
    // girando em −f (o polegar sai de dentro, passa por cima e vai para fora): cerca de −90°.
    const giro = depois.clone().multiply(antes.clone().invert());
    const sinalGiro = Math.sign(f.dot(new THREE.Vector3(giro.x, giro.y, giro.z)) * giro.w);
    expect(sinalGiro).toBe(-1);
    expect(giroAntebraco).toBeGreaterThan(80);
    expect(giroAntebraco).toBeLessThan(100);
  });

  it("curva os dedos para o lado da palma e leva o polegar para fora do cabo", async () => {
    const a = await carregar();
    const palmaLocal = normalDaPalmaLocal(a, "l");
    apontarAntebraco(a, "l", Z);
    aplicarPegada({
      personagem: a.cena,
      lado: "l",
      eixo: X,
      tipo: "pronada",
      raio: 0.014,
      referencia: Y,
    });
    const palma = normalDaPalma(a, "l", palmaLocal);
    const mao = mundo(a.osso("hand_l"));
    const nos = mundo(a.osso("middle_01_l")).sub(mao).dot(palma);
    for (const dedo of ["index", "middle", "ring", "pinky"]) {
      const ponta = mundo(a.osso(`${dedo}_04_leaf_l`))
        .sub(mao)
        .dot(palma);
      expect(ponta - nos, dedo).toBeGreaterThan(0.02);
    }
    const polegar = mundo(a.osso("thumb_04_leaf_l")).sub(mao).dot(palma);
    expect(polegar - nos).toBeGreaterThan(2 * 0.014);
  });

  it("é idempotente: aplicar duas vezes dá o mesmo resultado", async () => {
    const a = await carregar();
    apontarAntebraco(a, "r", Z);
    const pegada = {
      personagem: a.cena,
      lado: "r" as const,
      eixo: X,
      tipo: "pronada" as const,
      raio: 0.02,
      referencia: Y,
    };
    aplicarPegada(pegada);
    a.cena.updateMatrixWorld(true);
    const dedo = mundo(a.osso("index_04_leaf_r"));
    const polegar = mundo(a.osso("thumb_04_leaf_r"));
    apontarAntebraco(a, "r", Z);
    aplicarPegada(pegada);
    a.cena.updateMatrixWorld(true);
    expect(mundo(a.osso("index_04_leaf_r")).distanceTo(dedo)).toBeLessThan(1e-6);
    expect(mundo(a.osso("thumb_04_leaf_r")).distanceTo(polegar)).toBeLessThan(1e-6);
  });

  it("usa o repouso fornecido em vez da pose em que encontra os ossos", async () => {
    // Referência: personagem recém-carregado, em repouso.
    const ref = await carregar();
    apontarAntebraco(ref, "l", Z);
    aplicarPegada({
      personagem: ref.cena,
      lado: "l",
      eixo: X,
      tipo: "pronada",
      raio: 0.014,
      referencia: Y,
    });
    ref.cena.updateMatrixWorld(true);

    // Mesmo personagem, mas a mão, um dedo e o polegar já estão fora do repouso na 1ª chamada.
    const a = await carregar();
    const giro = new THREE.Quaternion().setFromAxisAngle(X, 0.7);
    for (const nome of ["hand_l", "index_01_l", "thumb_01_l"])
      a.osso(nome).quaternion.multiply(giro);
    apontarAntebraco(a, "l", Z);
    a.osso("hand_l").quaternion.multiply(giro);
    aplicarPegada({
      personagem: a.cena,
      lado: "l",
      eixo: X,
      tipo: "pronada",
      raio: 0.014,
      referencia: Y,
      repouso: (osso) => a.repouso.get(osso.name)!,
    });
    a.cena.updateMatrixWorld(true);
    for (const nome of ["hand_l", "index_04_leaf_l", "thumb_04_leaf_l", "pinky_04_leaf_l"])
      expect(mundo(a.osso(nome)).distanceTo(mundo(ref.osso(nome))), nome).toBeLessThan(1e-6);
  });

  for (const lado of LADOS)
    for (const tipo of ["pronada", "supinada"] as const)
      it(`${tipo} (${lado}): sem saltos de rotação ao girar o antebraço uma volta inteira`, async () => {
        const a = await carregar();
        const mao = a.osso(`hand_${lado}`);
        const antebraco = a.osso(`lowerarm_${lado}`);
        let anterior: [THREE.Quaternion, THREE.Quaternion] | undefined;
        let saltoMao = 0;
        let saltoAntebraco = 0;
        for (let graus = -90; graus <= 270; graus += 2) {
          // −90° = para trás, 0° = para baixo, 90° = para a frente, 180° = para cima (plano y-z).
          const t = graus * GRAU;
          apontarAntebraco(a, lado, new THREE.Vector3(0, -Math.cos(t), Math.sin(t)));
          aplicarPegada({ personagem: a.cena, lado, eixo: X, tipo, raio: 0.014, referencia: Y });
          a.cena.updateMatrixWorld(true);
          const atual: [THREE.Quaternion, THREE.Quaternion] = [
            rotacaoMundo(mao),
            rotacaoMundo(antebraco),
          ];
          if (anterior) {
            saltoMao = Math.max(saltoMao, anterior[0].angleTo(atual[0]) / GRAU);
            // Numa volta completa a torção pedida em relação ao antebraço da IK (giro mínimo a
            // partir da pose em T) dá uma volta inteira, então a metade do antebraço precisa
            // "virar" em algum ponto. Isso cai exatamente no antebraço para trás (270°), onde a
            // pegada exigiria 180° de pronação; só esse passo fica de fora para o antebraço.
            if (graus !== 270)
              saltoAntebraco = Math.max(saltoAntebraco, anterior[1].angleTo(atual[1]) / GRAU);
          }
          anterior = atual;
        }
        expect(saltoMao).toBeLessThan(6);
        expect(saltoAntebraco).toBeLessThan(6);
      });
});
