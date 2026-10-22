import { describe, expect, it } from "vitest";
import { BIBLIOTECA } from "@/lib/dominio/sugestoes";
import { MOTIONS } from "./motions";
import { amostrarPose, misturarPoses, POSE_NEUTRA, pose, sequencia, vaivem } from "./pose";
import { normalizarNome, resolverMotion } from "./resolver";

const nomesDoCatalogo = [
  ...new Set(
    Object.values(BIBLIOTECA).flatMap((porGrupo) =>
      Object.values(porGrupo).flatMap((itens) => itens.map((i) => i.nome)),
    ),
  ),
];

describe("resolverMotion", () => {
  it("normaliza acentos, caixa e espaços", () => {
    expect(normalizarNome("  Tríceps   FRANCÊS ")).toBe("triceps frances");
  });

  it.each(nomesDoCatalogo)("reconhece o exercício do catálogo: %s", (nome) => {
    expect(resolverMotion(nome), nome).not.toBeNull();
  });

  it("cobre todos os nomes únicos do catálogo (≥ 130)", () => {
    expect(nomesDoCatalogo.length).toBeGreaterThanOrEqual(130);
  });

  it("ignora variações de carga e acentuação", () => {
    expect(resolverMotion("rosca direta pesada")?.id).toBe("rosca-direta");
    expect(resolverMotion("SUPINO RETO COM HALTERES")?.id).toBe("supino-halteres");
    expect(resolverMotion("Remada Curvada Pesada")?.id).toBe("remada-curvada");
    expect(resolverMotion("agachamento livre")?.id).toBe("agachamento-barra");
  });

  it("distingue variações com a mesma raiz", () => {
    expect(resolverMotion("Supino inclinado com halteres")?.id).toBe("supino-inclinado-halteres");
    expect(resolverMotion("Elevação de pernas na barra")?.id).toBe("elevacao-pernas-barra");
    expect(resolverMotion("Mergulho no banco")?.id).toBe("mergulho-banco");
    expect(resolverMotion("Crucifixo invertido")?.id).toBe("crucifixo-invertido");
  });

  it("devolve null para nomes vazios ou desconhecidos", () => {
    expect(resolverMotion("")).toBeNull();
    expect(resolverMotion("   ")).toBeNull();
    expect(resolverMotion("Exercício inventado xyz")).toBeNull();
  });

  it("só aponta para motions existentes", () => {
    const ids = new Set(MOTIONS.map((m) => m.id));
    expect(ids.size).toBe(MOTIONS.length);
    for (const nome of nomesDoCatalogo) expect(ids.has(resolverMotion(nome)?.id ?? "")).toBe(true);
  });
});

describe("motions", () => {
  it.each(MOTIONS.map((m) => [m.id, m] as const))("%s tem metadados e poses finitas", (_id, m) => {
    expect(m.rotulo.length).toBeGreaterThan(2);
    expect(m.primarios.length).toBeGreaterThan(0);
    expect(m.dica.length).toBeGreaterThan(10);
    expect(m.duracao).toBeGreaterThan(0);
    for (let i = 0; i <= 8; i++) {
      const p = m.amostrar(i / 8);
      const valores = [
        p.raizY,
        p.raizZ,
        p.raizPitch,
        p.tronco,
        p.troncoRot,
        p.troncoLat,
        p.pescoco,
        p.salto,
        ...Object.values(p.e),
        ...Object.values(p.d),
      ];
      expect(valores.every(Number.isFinite), `${m.id} fase ${i}/8`).toBe(true);
    }
  });

  it.each(MOTIONS.map((m) => [m.id, m] as const))(
    "%s fecha o ciclo (fase 0 = fase 1)",
    (_id, m) => {
      const a = m.amostrar(0);
      const b = m.amostrar(1 - 1e-9);
      expect(b.tronco).toBeCloseTo(a.tronco, 3);
      expect(b.e.cotovelo).toBeCloseTo(a.e.cotovelo, 3);
      expect(b.d.joelho).toBeCloseTo(a.d.joelho, 3);
    },
  );
});

describe("pose", () => {
  it("pose() aplica ambos/e/d sobre a base sem mutá-la", () => {
    const p = pose({ ambos: { cotovelo: 90 }, e: { cotovelo: 45 }, tronco: 10 });
    expect(p.e.cotovelo).toBe(45);
    expect(p.d.cotovelo).toBe(90);
    expect(p.tronco).toBe(10);
    expect(POSE_NEUTRA.e.cotovelo).toBe(0);
  });

  it("misturarPoses interpola nos extremos e no meio", () => {
    const a = pose({ tronco: 0, ambos: { joelho: 0 } });
    const b = pose({ tronco: 40, ambos: { joelho: 100 } });
    expect(misturarPoses(a, b, 0).tronco).toBe(0);
    expect(misturarPoses(a, b, 1).e.joelho).toBe(100);
    expect(misturarPoses(a, b, 0.5).d.joelho).toBe(50);
  });

  it("vaivem vai de início a fim e volta, com pausa nos extremos", () => {
    const f = vaivem(pose({ tronco: 0 }), pose({ tronco: 60 }), 0.1);
    expect(f(0).tronco).toBe(0);
    expect(f(0.05).tronco).toBeCloseTo(0, 6);
    expect(f(0.5).tronco).toBeCloseTo(60, 6);
    expect(f(0.25).tronco).toBeGreaterThan(0);
    expect(f(0.25).tronco).toBeLessThan(60);
    expect(f(0.25).tronco).toBeCloseTo(f(0.75).tronco, 6);
    expect(f(1 - 1e-9).tronco).toBeCloseTo(0, 6);
  });

  it("sequencia passa por cada pose e volta à primeira", () => {
    const f = sequencia([pose({ tronco: 0 }), pose({ tronco: 30 }), pose({ tronco: 60 })]);
    expect(f(0).tronco).toBe(0);
    expect(f(1 / 3).tronco).toBeCloseTo(30, 6);
    expect(f(2 / 3).tronco).toBeCloseTo(60, 6);
    expect(f(1).tronco).toBe(0);
  });

  it("amostrarPose repete a cada duração e aceita tempo negativo", () => {
    const m = { duracao: 2, amostrar: vaivem(pose({ tronco: 0 }), pose({ tronco: 50 }), 0) };
    expect(amostrarPose(m, 1).tronco).toBeCloseTo(50, 6);
    expect(amostrarPose(m, 3).tronco).toBeCloseTo(50, 6);
    expect(amostrarPose(m, -1).tronco).toBeCloseTo(50, 6);
  });
});
