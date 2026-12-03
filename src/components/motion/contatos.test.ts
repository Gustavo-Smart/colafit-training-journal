import { readFile } from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PECA_CHAO, type Estado, type Montagem } from "@/lib/motions/montagem";
import { MONTAGENS } from "@/lib/motions/montagens";
import { MOTIONS } from "@/lib/motions/motions";
import type { Motion } from "@/lib/motions/tipos";
import { carregarAtleta } from "./atleta";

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

const ABERTURA = 0.55;
/**
 * Barra ao alcance dos braços na pose da remada curvada: os ombros ficam em
 * (±0.21, 1.36, 0.26), então (±0.275, 0.98, 0.40) está a ~0.41 m de cada ombro
 * (braço + antebraço + palma ≈ 0.56 m).
 */
const BARRA: Estado = { "barra.y": 0.98, "barra.z": 0.4 };

function remadaCom(estado: Estado, contatos?: Montagem["contatos"]): Motion {
  const base = MOTIONS.find((m) => m.id === "remada-curvada")!;
  return {
    ...base,
    montagem: {
      pecas: [{ id: "barra", tipo: "barra", abertura: ABERTURA }],
      trajetoria: () => estado,
      contatos: contatos ?? [
        { parte: "maoE", peca: "barra", ponto: "maoE", tipo: "pegada", pegada: "pronada" },
        { parte: "maoD", peca: "barra", ponto: "maoD", tipo: "pegada", pegada: "pronada" },
        { parte: "peE", peca: PECA_CHAO, ponto: "plano", tipo: "apoio" },
        { parte: "peD", peca: PECA_CHAO, ponto: "plano", tipo: "apoio" },
      ],
    },
  };
}

const erroDe = (ator: Awaited<ReturnType<typeof carregarAtleta>>, parte: string) =>
  ator.erroContatos().find((e) => e.contato.parte === parte)!.erro;

describe("contatos do atleta com equipamento fixo", () => {
  it("leva as palmas até a barra", async () => {
    simularFetch();
    const ator = await carregarAtleta(remadaCom(BARRA), "#f59e0b");
    ator.amostrar(0);
    expect(ator.erroContatos()).toHaveLength(4);
    expect(erroDe(ator, "maoE")).toBeLessThan(0.01);
    expect(erroDe(ator, "maoD")).toBeLessThan(0.01);
    // Palma medida de forma independente do solver.
    const palma = ator.grupo.getObjectByName("palma_l")!.getWorldPosition(new THREE.Vector3());
    expect(palma.distanceTo(new THREE.Vector3(ABERTURA / 2, 0.98, 0.4))).toBeLessThan(0.01);
    // Pés assentados no chão.
    expect(erroDe(ator, "peE")).toBeLessThan(0.01);
    expect(erroDe(ator, "peD")).toBeLessThan(0.01);
    ator.dispose();
  });

  it("a barra não se mexe quando a pose muda de fase: a posição vem da trajetória", async () => {
    simularFetch();
    const motion = remadaCom(BARRA);
    const ator = await carregarAtleta(motion, "#f59e0b");
    const barra = ator.grupo.getObjectByName("barra")!;
    const maos: THREE.Vector3[] = [];
    for (const fase of [0, 0.5]) {
      ator.amostrar(fase * motion.duracao);
      const ponto = ator.equipamento!.ponto("barra", "maoE").posicao;
      expect(ponto.toArray()).toEqual([ABERTURA / 2, 0.98, 0.4]);
      expect(barra.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([0, 0.98, 0.4]);
      expect(erroDe(ator, "maoE")).toBeLessThan(0.01);
      maos.push(ator.grupo.getObjectByName("palma_l")!.getWorldPosition(new THREE.Vector3()));
    }
    // As palmas continuam na barra nas duas fases, mesmo com a pose dos braços mudando.
    expect(maos[0]!.distanceTo(maos[1]!)).toBeLessThan(0.02);
    ator.dispose();
  });

  it("com alvo inalcançável reporta o erro sem esticar o braço além do alcance", async () => {
    simularFetch();
    const ator = await carregarAtleta(remadaCom({ "barra.y": 3, "barra.z": 0.4 }), "#f59e0b");
    const pos = (nome: string) =>
      ator.grupo.getObjectByName(nome)!.getWorldPosition(new THREE.Vector3());
    // Comprimentos e offsets locais de repouso, lidos antes de qualquer pose.
    ator.grupo.updateMatrixWorld(true);
    const repouso = new Map<string, { braco: number; antebraco: number; locais: number[][] }>();
    for (const s of ["l", "r"]) {
      repouso.set(s, {
        braco: pos(`upperarm_${s}`).distanceTo(pos(`lowerarm_${s}`)),
        antebraco: pos(`lowerarm_${s}`).distanceTo(pos(`hand_${s}`)),
        locais: [`lowerarm_${s}`, `hand_${s}`].map((n) =>
          ator.grupo.getObjectByName(n)!.position.toArray(),
        ),
      });
    }
    ator.amostrar(0);
    expect(erroDe(ator, "maoE")).toBeGreaterThan(0.5);
    expect(erroDe(ator, "maoD")).toBeGreaterThan(0.5);
    ator.grupo.updateMatrixWorld(true);
    ator.grupo.traverse((no) => {
      if (!(no instanceof THREE.Bone)) return;
      expect(no.position.toArray().every(Number.isFinite), `${no.name} posição`).toBe(true);
      expect(no.quaternion.toArray().every(Number.isFinite), `${no.name} quaternion`).toBe(true);
    });
    for (const s of ["l", "r"]) {
      const r = repouso.get(s)!;
      const ombro = pos(`upperarm_${s}`);
      const cotovelo = pos(`lowerarm_${s}`);
      const punho = pos(`hand_${s}`);
      // Nenhum osso esticado: offsets locais intactos e comprimentos iguais aos de repouso.
      expect(
        [`lowerarm_${s}`, `hand_${s}`].map((n) =>
          ator.grupo.getObjectByName(n)!.position.toArray(),
        ),
      ).toEqual(r.locais);
      expect(Math.abs(ombro.distanceTo(cotovelo) - r.braco)).toBeLessThan(1e-4);
      expect(Math.abs(cotovelo.distanceTo(punho) - r.antebraco)).toBeLessThan(1e-4);
      expect(ombro.distanceTo(punho)).toBeLessThanOrEqual(r.braco + r.antebraco + 1e-3);
    }
    ator.dispose();
  });

  it("sem montagem não há contatos nem equipamento na cena", async () => {
    simularFetch();
    const motion = MOTIONS.find((m) => m.id === "elevacao-lateral")!;
    const ator = await carregarAtleta(motion, "#f59e0b");
    ator.amostrar(0);
    expect(ator.erroContatos()).toEqual([]);
    expect(ator.grupo.children).toHaveLength(2);
    ator.dispose();
  });

  it("rejeita montagem com contato para peça inexistente", async () => {
    simularFetch();
    const motion = remadaCom(BARRA, [
      { parte: "maoE", peca: "polia", ponto: "maoE", tipo: "pegada" },
    ]);
    await expect(carregarAtleta(motion, "#f59e0b")).rejects.toThrow(/peça/i);
  });

  it("assento e encosto: folga padrão do equipamento e sem erro falso com o tronco inclinado", async () => {
    simularFetch();
    const base = MOTIONS.find((m) => m.id === "leg-press")!;
    const motion: Motion = {
      ...base,
      amostrar: (fase) => ({ ...base.amostrar(fase), tronco: 20 }),
      montagem: {
        pecas: [{ id: "lp", tipo: "leg-press" }],
        trajetoria: () => ({ "lp.avanco": 0 }),
        contatos: [
          { parte: "quadril", peca: "lp", ponto: "quadril", tipo: "apoio" },
          { parte: "costas", peca: "lp", ponto: "costas", tipo: "apoio" },
        ],
      },
    };
    const ator = await carregarAtleta(motion, "#f59e0b");
    ator.amostrar(0);
    expect(erroDe(ator, "quadril")).toBeLessThan(1e-6);
    expect(erroDe(ator, "costas")).toBeLessThan(1e-6);
    ator.dispose();
  });

  it("rejeita no carregamento o quadril de uma polia sem assento", async () => {
    const comPolia = (assento: boolean): Motion => ({
      ...MOTIONS.find((m) => m.id === "remada-curvada")!,
      montagem: {
        pecas: [{ id: "polia", tipo: "polia", alta: true, abertura: ABERTURA, assento }],
        trajetoria: () => ({ "polia.y": 1.2, "polia.z": 0.5 }),
        contatos: [{ parte: "quadril", peca: "polia", ponto: "quadril", tipo: "apoio" }],
      },
    });
    simularFetch();
    await expect(carregarAtleta(comPolia(false), "#f59e0b")).rejects.toThrow(/ponto/i);
    // Com assento o mesmo contato carrega e amostra sem lançar.
    simularFetch();
    const ator = await carregarAtleta(comPolia(true), "#f59e0b");
    expect(() => ator.amostrar(0)).not.toThrow();
    ator.dispose();
  });

  it.each(Object.keys(MONTAGENS))("a montagem de %s carrega e amostra sem lançar", async (id) => {
    const motion = MOTIONS.find((m) => m.id === id);
    expect(motion, `${id} fora do catálogo`).toBeDefined();
    expect(motion!.montagem).toBe(MONTAGENS[id]);
    simularFetch();
    const ator = await carregarAtleta(motion!, "#f59e0b");
    expect(() => ator.amostrar(0)).not.toThrow();
    expect(ator.erroContatos()).toHaveLength(MONTAGENS[id]!.contatos.length);
    ator.dispose();
  });

  it("rejeita montagem com contato para ponto inexistente", async () => {
    simularFetch();
    const motion = remadaCom(BARRA, [
      { parte: "maoE", peca: "barra", ponto: "inexistente", tipo: "pegada" },
    ]);
    await expect(carregarAtleta(motion, "#f59e0b")).rejects.toThrow(/ponto/i);
  });
});
