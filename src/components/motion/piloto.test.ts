import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MOTION_POR_ID } from "@/lib/motions/motions";
import { aplicarDestaques, carregarPiloto, liberarGrupo, PILOTOS, validarClipe } from "./piloto";

let bytes: ArrayBuffer;
let dados: ReturnType<typeof THREE.AnimationClip.toJSON>[];
beforeAll(async () => {
  const buffer = await readFile(path.resolve("public/motions/atleta.glb"));
  bytes = new ArrayBuffer(buffer.byteLength);
  new Uint8Array(bytes).set(buffer);
  dados = JSON.parse(await readFile(path.resolve("public/motions/clips.json"), "utf8"));
});
afterEach(() => vi.unstubAllGlobals());
const carregarModelo = async () => (await new GLTFLoader().parseAsync(bytes.slice(0), "")).scene;
function simularFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith(".glb")
        ? { ok: true, arrayBuffer: async () => bytes.slice(0) }
        : { ok: true, json: async () => dados },
    ),
  );
}

describe("recursos reais do piloto", () => {
  it("limita o piloto às famílias aprovadas e mantém o modelo abaixo de 500 KB", () => {
    expect(Object.keys(PILOTOS)).toEqual([
      "agachamento",
      "agachamento-barra",
      "supino-reto",
      "corrida",
    ]);
    expect(bytes.byteLength).toBeLessThan(500_000);
  });

  it.each(Object.keys(PILOTOS))("%s tem trilhas válidas e fecha o ciclo", async (id) => {
    const scene = await carregarModelo();
    const json = dados.find((c) => c.name === id)!;
    const clip = THREE.AnimationClip.parse(json);
    expect(() => validarClipe(clip, scene)).not.toThrow();
    for (const track of clip.tracks) {
      const width = track.getValueSize();
      for (let i = 0; i < width; i++)
        expect(track.values.at(-width + i)).toBeCloseTo(track.values[i]!, 5);
    }
    liberarGrupo(scene);
  });

  it("recusa trilhas com alvo inexistente, valores não finitos e quaternions inválidos", async () => {
    const scene = await carregarModelo();
    for (const tipo of ["alvo", "valor", "quaternion"]) {
      const clip = THREE.AnimationClip.parse(dados[0]!);
      if (tipo === "alvo") clip.tracks[1]!.name = "inexistente.quaternion";
      else if (tipo === "valor") clip.tracks[0]!.values[0] = NaN;
      else clip.tracks[1]!.values[3] = 2;
      expect(() => validarClipe(clip, scene)).toThrow();
    }
    liberarGrupo(scene);
  });

  it.each(["agachamento", "agachamento-barra"])(
    "%s mantém os pés e a sola apoiados com erro menor que 1 cm",
    async (id) => {
      simularFetch();
      const ator = await carregarPiloto(MOTION_POR_ID.get(id)!, "#f59e0b");
      const footL = ator.grupo.getObjectByName("foot_l")!;
      const footR = ator.grupo.getObjectByName("foot_r")!;
      const initial = [footL, footR].map((foot) => {
        ator.amostrar(0);
        return foot.getWorldPosition(new THREE.Vector3());
      });
      let body!: THREE.SkinnedMesh;
      ator.grupo.traverse((n) => {
        if (n instanceof THREE.SkinnedMesh) body = n;
      });
      for (let i = 0; i <= 120; i++) {
        ator.amostrar((ator.duracao * i) / 120);
        for (const [j, foot] of [footL, footR].entries())
          expect(foot.getWorldPosition(new THREE.Vector3()).distanceTo(initial[j]!)).toBeLessThan(
            0.01,
          );
        if (i % 10 === 0) {
          let minY = Infinity;
          for (let vertex = 0; vertex < body.geometry.getAttribute("position").count; vertex++)
            minY = Math.min(minY, body.getVertexPosition(vertex, new THREE.Vector3()).y);
          expect(Math.abs(minY)).toBeLessThan(0.01);
        }
      }
      ator.dispose();
    },
  );

  it("supino preserva pegada rígida, pés e apoio do quadril/costas no banco", async () => {
    simularFetch();
    const ator = await carregarPiloto(MOTION_POR_ID.get("supino-reto")!, "#3b82f6");
    const maoE = ator.grupo.getObjectByName("hand_l")!;
    const maoD = ator.grupo.getObjectByName("hand_r")!;
    const pelvis = ator.grupo.getObjectByName("pelvis")!;
    const foot = ator.grupo.getObjectByName("foot_l")!;
    ator.amostrar(0);
    const initial = foot.getWorldPosition(new THREE.Vector3());
    const quadril = pelvis.getWorldPosition(new THREE.Vector3());
    let body!: THREE.SkinnedMesh;
    ator.grupo.traverse((n) => {
      if (n instanceof THREE.SkinnedMesh) body = n;
    });
    for (let i = 0; i <= 120; i++) {
      ator.amostrar((ator.duracao * i) / 120);
      const a = maoE.getWorldPosition(new THREE.Vector3());
      const b = maoD.getWorldPosition(new THREE.Vector3());
      expect(Math.abs(a.distanceTo(b) - 0.68)).toBeLessThan(0.01);
      expect(Math.abs(a.y - b.y)).toBeLessThan(0.01);
      expect(Math.abs(a.z - b.z)).toBeLessThan(0.01);
      const barra = ator.grupo.getObjectByName("Barra")!;
      for (const mao of [maoE, maoD]) {
        const palma = barra.worldToLocal(mao.localToWorld(new THREE.Vector3(0, 0.07, 0.018)));
        expect(Math.hypot(palma.y, palma.z)).toBeLessThan(0.01);
      }
      expect(pelvis.getWorldPosition(new THREE.Vector3()).distanceTo(quadril)).toBeLessThan(0.01);
      expect(foot.getWorldPosition(new THREE.Vector3()).distanceTo(initial)).toBeLessThan(0.01);
    }
    // These independent mesh samples include skin deformation, not just bone positions.
    for (const [z0, z1] of [
      [-0.6, -0.1],
      [0.03, 0.28],
    ]) {
      let min = Infinity;
      for (let i = 0; i < body.geometry.getAttribute("position").count; i++) {
        const p = body.getVertexPosition(i, new THREE.Vector3());
        if (Math.abs(p.x) < 0.14 && p.z > z0! && p.z < z1!) min = Math.min(min, p.y);
      }
      expect(Math.abs(min - 0.4835)).toBeLessThan(0.01);
    }
    ator.dispose();
  });

  it("corrida mantém alternância contínua e não atravessa o chão", async () => {
    simularFetch();
    const ator = await carregarPiloto(MOTION_POR_ID.get("corrida")!, "#ef4444");
    let body!: THREE.SkinnedMesh;
    ator.grupo.traverse((n) => {
      if (n instanceof THREE.SkinnedMesh) body = n;
    });
    const diferencas: number[] = [];
    const alturas: number[] = [];
    for (let i = 0; i < 60; i++) {
      ator.amostrar((ator.duracao * i) / 60);
      const e = ator.grupo.getObjectByName("foot_l")!.getWorldPosition(new THREE.Vector3());
      const d = ator.grupo.getObjectByName("foot_r")!.getWorldPosition(new THREE.Vector3());
      diferencas.push(e.z - d.z);
      alturas.push(ator.grupo.getObjectByName("pelvis")!.getWorldPosition(new THREE.Vector3()).y);
      let minY = Infinity;
      const point = new THREE.Vector3();
      for (let vertex = 0; vertex < body.geometry.getAttribute("position").count; vertex += 5)
        minY = Math.min(minY, body.getVertexPosition(vertex, point).y);
      expect(minY).toBeGreaterThan(-0.01);
    }
    expect(Math.min(...diferencas)).toBeLessThan(-0.3);
    expect(Math.max(...diferencas)).toBeGreaterThan(0.3);
    expect(Math.max(...alturas) - Math.min(...alturas)).toBeGreaterThan(0.02);
    ator.dispose();
  });

  it("destaques são cores na superfície e cada instância tem esqueleto próprio", async () => {
    simularFetch();
    const motion = MOTION_POR_ID.get("agachamento")!;
    const a = await carregarPiloto(motion, "#f59e0b");
    const b = await carregarPiloto(motion, "#f59e0b");
    const children = a.grupo.children.length;
    aplicarDestaques(a.grupo, motion, "#f59e0b");
    expect(a.grupo.children.length).toBe(children);
    expect(a.grupo.getObjectByName("pelvis")).not.toBe(b.grupo.getObjectByName("pelvis"));
    a.amostrar(2);
    b.amostrar(0);
    expect(
      a.grupo
        .getObjectByName("pelvis")!
        .position.distanceTo(b.grupo.getObjectByName("pelvis")!.position),
    ).toBeGreaterThan(0.3);
    a.dispose();
    expect(() => b.amostrar(0.4)).not.toThrow();
    b.dispose();
  });

  it("permite nova tentativa após HTTP, modelo corrompido e clipe ausente", async () => {
    vi.resetModules();
    const { carregarPiloto: carregar } = await import("./piloto");
    let modo = "http";
    const fetchMock = vi.fn(async (url: string) => ({
      ok: modo !== "http",
      arrayBuffer: async () => (modo === "modelo" ? new ArrayBuffer(8) : bytes.slice(0)),
      json: async () => (modo === "clipe" ? [] : dados),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const motion = MOTION_POR_ID.get("agachamento")!;
    for (const falha of ["http", "modelo", "clipe"]) {
      modo = falha;
      await expect(carregar(motion, "#f59e0b")).rejects.toThrow();
    }
    modo = "ok";
    const ator = await carregar(motion, "#f59e0b");
    expect(fetchMock).toHaveBeenCalledTimes(8);
    expect(() => ator.amostrar(2)).not.toThrow();
    ator.dispose();
  });
});
