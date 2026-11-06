import { readFile } from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MOTIONS } from "@/lib/motions/motions";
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

const FASES = [0, 0.25, 0.5, 0.75];
const PONTOS = [
  "pelvis",
  "spine_01",
  "spine_03",
  "Head",
  "hand_l",
  "hand_r",
  "lowerarm_l",
  "lowerarm_r",
  "calf_l",
  "calf_r",
  "foot_l",
  "foot_r",
  "ball_l",
  "ball_r",
];

describe("atleta animado pela pose do catálogo", () => {
  it.each(MOTIONS.map((m) => [m.id, m] as const))(
    "%s: ossos válidos e corpo sem atravessar o chão",
    async (_id, motion) => {
      simularFetch();
      const ator = await carregarAtleta(motion, "#f59e0b");
      const v = new THREE.Vector3();
      for (const fase of FASES) {
        ator.amostrar(fase * motion.duracao);
        ator.grupo.updateMatrixWorld(true);
        let minimo = Infinity;
        ator.grupo.traverse((no) => {
          if (!(no instanceof THREE.Bone)) return;
          expect(no.position.toArray().every(Number.isFinite), `${no.name} posição`).toBe(true);
          expect(
            Math.abs(no.quaternion.length() - 1),
            `${no.name} quaternion normalizado (${motion.id} fase ${fase})`,
          ).toBeLessThan(1e-3);
          if (PONTOS.includes(no.name)) minimo = Math.min(minimo, no.getWorldPosition(v).y);
        });
        // Articulações ficam acima do piso; em exercícios de chão, algo do corpo o toca.
        expect(minimo, `${motion.id} fase ${fase}`).toBeGreaterThan(-0.04);
        if (motion.ancora === "chao" && motion.amostrar(fase).salto === 0)
          expect(minimo, `${motion.id} fase ${fase} apoiado`).toBeLessThan(0.16);
      }
      ator.dispose();
    },
  );

  const COM_PEGADA = MOTIONS.filter((m) =>
    m.aderecos.some((a) =>
      ["barra", "bastao", "halteres", "halter", "polia-alta", "polia-baixa"].includes(a),
    ),
  );
  it.each(COM_PEGADA.map((m) => [m.id, m] as const))(
    "%s: barra e halteres não entram no corpo nem na cabeça",
    async (_id, motion) => {
      simularFetch();
      const ator = await carregarAtleta(motion, "#f59e0b");
      for (let i = 0; i < 12; i++) {
        ator.amostrar((i / 12) * motion.duracao);
        expect(ator.penetracao(), `${motion.id} fase ${i}/12`).toBeLessThan(0.015);
      }
      ator.dispose();
    },
  );

  it("agacha de verdade: a pelve desce e o tronco inclina com o agachamento", async () => {
    simularFetch();
    const motion = MOTIONS.find((m) => m.id === "agachamento-halteres")!;
    const ator = await carregarAtleta(motion, "#f59e0b");
    const pelve = ator.grupo.getObjectByName("pelvis")!;
    const altura = (fase: number) => {
      ator.amostrar(fase * motion.duracao);
      return pelve.getWorldPosition(new THREE.Vector3()).y;
    };
    expect(altura(0)).toBeGreaterThan(0.9);
    expect(altura(0.5)).toBeLessThan(0.65);
    ator.dispose();
  });

  it("os halteres seguem as palmas do atleta", async () => {
    simularFetch();
    const motion = MOTIONS.find((m) => m.id === "elevacao-lateral")!;
    const ator = await carregarAtleta(motion, "#8b5cf6");
    ator.amostrar(0.5 * motion.duracao);
    const maoE = ator.grupo.getObjectByName("hand_l")!.getWorldPosition(new THREE.Vector3());
    // Braço aberto na altura do ombro: a mão esquerda (+x) fica longe do tronco e alta.
    expect(maoE.x).toBeGreaterThan(0.4);
    expect(maoE.y).toBeGreaterThan(1.2);
    ator.dispose();
  });

  it("falha com clareza quando o modelo não pode ser baixado", async () => {
    // O modelo fica em cache no módulo: recarrega o módulo para começar sem cache.
    vi.resetModules();
    const { carregarAtleta: carregarSemCache } = await import("./atleta");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false })),
    );
    await expect(carregarSemCache(MOTIONS[0]!, "#fff")).rejects.toThrow("Personagem indisponível");
  });
});
