import { readFile } from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PECA_CHAO } from "@/lib/motions/montagem";
import { MOTION_POR_ID } from "@/lib/motions/motions";
import type { Motion } from "@/lib/motions/tipos";
import { carregarAtleta, type AtorAtleta } from "./atleta";

/**
 * Rotação de mundo do antebraço de cada lado na primeira chamada de `aplicarPegada` do quadro,
 * isto é, antes de qualquer torção da pegada (o teste limpa o mapa antes de cada `amostrar`).
 */
const antebracoAntesDaPegada = vi.hoisted(() => new Map<string, THREE.Quaternion>());
vi.mock("./pegada", async (original) => {
  const modulo = await original<typeof import("./pegada")>();
  return {
    ...modulo,
    aplicarPegada: (e: Parameters<typeof modulo.aplicarPegada>[0]) => {
      if (!antebracoAntesDaPegada.has(e.lado)) {
        const antebraco = e.personagem.getObjectByName(`lowerarm_${e.lado}`)!;
        antebracoAntesDaPegada.set(
          e.lado,
          antebraco.getWorldQuaternion(antebraco.quaternion.clone()),
        );
      }
      modulo.aplicarPegada(e);
    },
  };
});

let bytes: ArrayBuffer;
beforeAll(async () => {
  const buffer = await readFile(path.resolve("public/motions/atleta.glb"));
  bytes = new ArrayBuffer(buffer.byteLength);
  new Uint8Array(bytes).set(buffer);
});
afterEach(() => vi.unstubAllGlobals());

function simularFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, arrayBuffer: async () => bytes.slice(0) })),
  );
}

const PILOTOS: readonly string[] = [
  "remada-curvada",
  "puxada-frente",
  "leg-press",
  "cadeira-extensora",
];
const FASES = 12;
const FASES_CONTINUIDADE = 48;
const GRAU = 180 / Math.PI;
const LADOS = ["l", "r"] as const;

async function carregar(id: string) {
  const motion = MOTION_POR_ID.get(id)!;
  simularFetch();
  const ator = await carregarAtleta(motion, "#f59e0b");
  ator.grupo.updateMatrixWorld(true);
  // Rotações de mundo de repouso, lidas antes de qualquer pose.
  const repouso = new Map<string, THREE.Quaternion>();
  ator.grupo.traverse((no) => {
    if (no instanceof THREE.Bone)
      repouso.set(no.name, no.getWorldQuaternion(new THREE.Quaternion()));
  });
  return { motion, ator, repouso };
}

const pos = (ator: AtorAtleta, nome: string) =>
  ator.grupo.getObjectByName(nome)!.getWorldPosition(new THREE.Vector3());
const quat = (ator: AtorAtleta, nome: string) =>
  ator.grupo.getObjectByName(nome)!.getWorldQuaternion(new THREE.Quaternion());

/** Ângulo interno (graus) na junta `b` entre os segmentos b→a e b→c. */
const anguloInterno = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
  a.clone().sub(b).angleTo(c.clone().sub(b)) * GRAU;

/** Frente (+z) de um osso no mundo, sem a rotação de repouso. */
function frenteDe(ator: AtorAtleta, repouso: Map<string, THREE.Quaternion>, nome: string) {
  const delta = quat(ator, nome).multiply(repouso.get(nome)!.clone().invert());
  return new THREE.Vector3(0, 0, 1).applyQuaternion(delta);
}

/** Ângulo (graus, em (−180°, 180°]) da torção de `q` em torno do eixo unitário `eixo`. */
function torcaoEmGraus(q: THREE.Quaternion, eixo: THREE.Vector3) {
  const projecao = q.x * eixo.x + q.y * eixo.y + q.z * eixo.z;
  const angulo = 2 * Math.atan2(projecao, q.w) * GRAU;
  return THREE.MathUtils.euclideanModulo(angulo + 180, 360) - 180;
}

const anguloJoelho = (ator: AtorAtleta, s: string) =>
  anguloInterno(pos(ator, `thigh_${s}`), pos(ator, `calf_${s}`), pos(ator, `foot_${s}`));

function amostrarFase(ator: AtorAtleta, motion: Motion, fase: number) {
  ator.amostrar(fase * motion.duracao);
  ator.grupo.updateMatrixWorld(true);
}

describe("exercícios-piloto com equipamento fixo e contatos", () => {
  it.each(PILOTOS)("%s: contatos resolvidos em todas as fases", async (id) => {
    const { motion, ator, repouso } = await carregar(id);
    expect(motion.montagem, "piloto sem montagem").toBeDefined();
    for (let i = 0; i < FASES; i++) {
      amostrarFase(ator, motion, i / FASES);
      const erros = ator.erroContatos();
      expect(erros).toHaveLength(motion.montagem!.contatos.length);
      for (const { contato, erro } of erros) {
        const membro = /^(mao|pe|tornozelo)/.test(contato.parte) && contato.peca !== PECA_CHAO;
        expect(erro, `${id} fase ${i}/${FASES} ${contato.parte}`).toBeLessThan(
          membro ? 0.01 : 0.03,
        );
        // Pernas medidas de forma independente do solver.
        const s = contato.parte.endsWith("E") ? "l" : "r";
        if (contato.peca === PECA_CHAO) continue;
        const ponto = ator.equipamento!.ponto(contato.peca, contato.ponto);
        if (contato.parte.startsWith("pe")) {
          expect(
            pos(ator, `sola_${s}`).distanceTo(ponto.posicao),
            `${id} fase ${i} sola ${s}`,
          ).toBeLessThan(0.01);
          // Sola apoiada: o "cima" do pé coincide com a normal da plataforma.
          const delta = quat(ator, `foot_${s}`).multiply(
            repouso.get(`foot_${s}`)!.clone().invert(),
          );
          const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(delta);
          expect(cima.dot(ponto.normal), `${id} fase ${i} sola ${s} alinhada`).toBeGreaterThan(
            0.99,
          );
        } else if (contato.parte.startsWith("tornozelo")) {
          const alvo = ponto.posicao.clone().addScaledVector(ponto.normal, contato.folga ?? 0);
          expect(
            pos(ator, `foot_${s}`).distanceTo(alvo),
            `${id} fase ${i} tornozelo ${s}`,
          ).toBeLessThan(0.01);
        }
      }
      expect(ator.penetracao(), `${id} fase ${i} penetração`).toBeLessThan(0.015);

      ator.grupo.traverse((no) => {
        if (!(no instanceof THREE.Bone)) return;
        expect(no.position.toArray().every(Number.isFinite), `${no.name} posição`).toBe(true);
        expect(no.quaternion.toArray().every(Number.isFinite), `${no.name} quaternion`).toBe(true);
        expect(Math.abs(no.quaternion.length() - 1), `${no.name} |q|`).toBeLessThan(1e-3);
      });

      // Pés e pontas dos pés nunca atravessam o chão.
      for (const s of LADOS) {
        for (const nome of [`foot_${s}`, `ball_${s}`, `ball_leaf_${s}`, `sola_${s}`]) {
          expect(pos(ator, nome).y, `${id} fase ${i} ${nome}`).toBeGreaterThanOrEqual(-0.02);
        }
      }

      // Limites de articulação: cotovelo e joelho sem hiperextensão, joelho à frente.
      const frente = frenteDe(ator, repouso, "pelvis");
      for (const s of LADOS) {
        const cotovelo = anguloInterno(
          pos(ator, `upperarm_${s}`),
          pos(ator, `lowerarm_${s}`),
          pos(ator, `hand_${s}`),
        );
        expect(cotovelo, `${id} fase ${i} cotovelo ${s}`).toBeLessThanOrEqual(178);
        expect(anguloJoelho(ator, s), `${id} fase ${i} joelho ${s}`).toBeLessThanOrEqual(178);
        const quadril = pos(ator, `thigh_${s}`);
        const linha = pos(ator, `foot_${s}`).sub(quadril).normalize();
        const joelho = pos(ator, `calf_${s}`).sub(quadril);
        joelho.addScaledVector(linha, -joelho.dot(linha));
        expect(
          joelho.dot(frente),
          `${id} fase ${i} joelho ${s} atrás da linha`,
        ).toBeGreaterThanOrEqual(0);
      }
    }
    ator.dispose();
  });

  it.each(PILOTOS)("%s: mãos contínuas ao longo do ciclo e na virada", async (id) => {
    const { motion, ator, repouso } = await carregar(id);
    const amostras: Record<string, THREE.Quaternion[]> = {};
    const ossosAmostrados = LADOS.flatMap((s) => [`hand_${s}`, `lowerarm_${s}`]);
    for (const nome of ossosAmostrados) amostras[nome] = [];
    for (let i = 0; i < FASES_CONTINUIDADE; i++) {
      amostrarFase(ator, motion, i / FASES_CONTINUIDADE);
      const frente = frenteDe(ator, repouso, "spine_03");
      for (const nome of ossosAmostrados) amostras[nome]!.push(quat(ator, nome));
      for (const s of LADOS) {
        // A pegada só "vira" com o antebraço apontando para trás (ver pegada.ts).
        const antebraco = pos(ator, `hand_${s}`)
          .sub(pos(ator, `lowerarm_${s}`))
          .normalize();
        expect(antebraco.dot(frente), `${id} fase ${i} antebraço ${s} para trás`).toBeGreaterThan(
          -0.5,
        );
      }
    }
    // Mãos e antebraços (a torção da pegada também passa pelo antebraço), incluindo a virada.
    for (const nome of ossosAmostrados) {
      const qs = amostras[nome]!;
      for (let i = 0; i < qs.length; i++) {
        const salto = qs[i]!.angleTo(qs[(i + 1) % qs.length]!) * GRAU;
        expect(salto, `${id} ${nome} amostra ${i}`).toBeLessThan(15);
      }
    }

    const epsilon = motion.duracao / 480;
    ator.amostrar(motion.duracao - epsilon);
    ator.grupo.updateMatrixWorld(true);
    const antes = LADOS.map((s) => pos(ator, `hand_${s}`));
    ator.amostrar(0);
    ator.grupo.updateMatrixWorld(true);
    LADOS.forEach((s, k) => {
      expect(pos(ator, `hand_${s}`).distanceTo(antes[k]!), `${id} virada ${s}`).toBeLessThan(0.02);
    });
    ator.dispose();
  });

  it.each(PILOTOS)(
    "%s: torção da pegada dividida meio a meio entre antebraço e mão",
    async (id) => {
      const { motion, ator } = await carregar(id);
      // Rotação local de repouso da mão (o atleta ainda não recebeu nenhuma pose).
      const maoRepouso = new Map(
        LADOS.map((s) => [s, ator.grupo.getObjectByName(`hand_${s}`)!.quaternion.clone()]),
      );
      const ladosComPegada = motion
        .montagem!.contatos.filter((c) => c.parte.startsWith("mao") && c.peca !== PECA_CHAO)
        .map((c) => (c.parte === "maoE" ? "l" : "r"));
      for (let i = 0; i < FASES; i++) {
        antebracoAntesDaPegada.clear();
        amostrarFase(ator, motion, i / FASES);
        for (const s of ladosComPegada) {
          const antes = antebracoAntesDaPegada.get(s);
          expect(antes, `${id} fase ${i} pegada ${s} não chamada`).toBeDefined();
          const antebraco = quat(ator, `lowerarm_${s}`);
          const f = pos(ator, `hand_${s}`)
            .sub(pos(ator, `lowerarm_${s}`))
            .normalize();
          // Torção da mão sobre o antebraço: mão de mundo contra "mão em repouso no antebraço".
          const maoSobreAntebraco = quat(ator, `hand_${s}`).multiply(
            antebraco.clone().multiply(maoRepouso.get(s)!).invert(),
          );
          const tMao = torcaoEmGraus(maoSobreAntebraco, f);
          // Torção que o antebraço ganhou desde antes da primeira chamada da pegada no quadro.
          const tAntebraco = torcaoEmGraus(antebraco.multiply(antes!.clone().invert()), f);
          const total = tMao + tAntebraco;
          expect(
            Math.abs(tMao - total / 2),
            `${id} fase ${i} ${s}: mão ${tMao.toFixed(1)}°, antebraço ${tAntebraco.toFixed(1)}°`,
          ).toBeLessThan(10);
        }
      }
      ator.dispose();
    },
  );

  it.each(PILOTOS)("%s: fases extremas batem com o movimento", async (id) => {
    const { motion, ator } = await carregar(id);
    const medir = (fase: number) => {
      amostrarFase(ator, motion, fase);
      return {
        maoY: (pos(ator, "palma_l").y + pos(ator, "palma_r").y) / 2,
        joelhos: LADOS.map((s) => anguloJoelho(ator, s)),
      };
    };
    const inicio = medir(0);
    const pico = medir(0.5);
    switch (id) {
      case "remada-curvada":
        expect(pico.maoY).toBeGreaterThan(inicio.maoY + 0.1);
        break;
      case "puxada-frente":
        expect(pico.maoY).toBeLessThan(inicio.maoY - 0.2);
        break;
      case "leg-press":
        expect(Math.max(...inicio.joelhos)).toBeLessThan(70);
        expect(Math.min(...pico.joelhos)).toBeGreaterThan(150);
        break;
      case "cadeira-extensora":
        expect(Math.max(...inicio.joelhos)).toBeLessThan(100);
        expect(Math.min(...pico.joelhos)).toBeGreaterThan(160);
        break;
    }
    ator.dispose();
  });
});
