import { describe, expect, it } from "vitest";
import { OBSERVACAO_CICLO, type DiaCiclo, type ModeloTreino } from "./constantes";
import { calcularCiclo, limitarSemanas } from "./ciclo";

const cicloCom = (treinos: Record<number, Partial<DiaCiclo>>): DiaCiclo[] =>
  [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    dia_semana: d,
    tipo: treinos[d] ? "treino" : "descanso",
    grupos_musculares: ["Peito"],
    foco: "geral",
    ...treinos[d],
  }));

const nenhuma = new Set<string>();

describe("calcularCiclo", () => {
  it("cenário 5 da spec: preserva dia existente e conta os criados", () => {
    // Treino seg (1) e qua (3); já existe treino na segunda 2026-11-02.
    const ciclo = cicloCom({ 1: {}, 3: {} });
    const r = calcularCiclo("2026-11-02", 2, ciclo, new Set(["2026-11-02"]), []);
    expect(r).toMatchObject({ ok: true, criados: 3, jaExistentes: 1, semModelo: 0 });
    expect(r.novos.map((n) => n.data)).toEqual(["2026-11-04", "2026-11-09", "2026-11-11"]);
    expect(r.novos.every((n) => n.observacoes === OBSERVACAO_CICLO)).toBe(true);
  });

  it("nunca devolve uma data já ocupada", () => {
    const ocupadas = new Set(["2026-11-02", "2026-11-09"]);
    const r = calcularCiclo("2026-11-02", 2, cicloCom({ 1: {} }), ocupadas, []);
    expect(r.criados).toBe(0);
    expect(r.jaExistentes).toBe(2);
    expect(r.novos).toEqual([]);
  });

  it("foco personalizado sem modelo conta como semModelo", () => {
    const r = calcularCiclo(
      "2026-11-02",
      1,
      cicloCom({ 1: { foco: "personalizado" } }),
      nenhuma,
      [],
    );
    expect(r).toMatchObject({ ok: true, criados: 0, semModelo: 1 });
  });

  it("foco personalizado com modelo usa os exercícios do modelo", () => {
    const modelo: ModeloTreino = {
      id: "m",
      nome: "Peito A",
      grupos_musculares: ["Peito"],
      exercicios: [{ nome: "Supino", series: "4", repeticoes: "8" }],
      criado_em: "2026-01-01",
    };
    const r = calcularCiclo("2026-11-02", 1, cicloCom({ 1: { foco: "personalizado" } }), nenhuma, [
      modelo,
    ]);
    expect(r.novos[0]?.exercicios).toEqual(modelo.exercicios);
  });

  it("valida data, semanas e presença de dia de treino", () => {
    const ciclo = cicloCom({ 1: {} });
    expect(calcularCiclo("2026-02-30", 4, ciclo, nenhuma, [])).toMatchObject({
      ok: false,
      erro: "Data de início inválida.",
    });
    expect(calcularCiclo("2026-11-02", 0, ciclo, nenhuma, []).ok).toBe(false);
    expect(calcularCiclo("2026-11-02", 27, ciclo, nenhuma, []).ok).toBe(false);
    expect(calcularCiclo("2026-11-02", 1.5, ciclo, nenhuma, []).ok).toBe(false);
    expect(calcularCiclo("2026-11-02", 4, cicloCom({}), nenhuma, []).erro).toMatch(
      /ao menos um dia/,
    );
  });

  it("aceita os limites 1 e 26 semanas", () => {
    const ciclo = cicloCom({ 1: {} });
    expect(calcularCiclo("2026-11-02", 1, ciclo, nenhuma, []).criados).toBe(1);
    expect(calcularCiclo("2026-11-02", 26, ciclo, nenhuma, []).criados).toBe(26);
  });
});

describe("limitarSemanas", () => {
  it("força o intervalo 1–26", () => {
    expect(limitarSemanas(0)).toBe(1);
    expect(limitarSemanas(99)).toBe(26);
    expect(limitarSemanas(Number.NaN)).toBe(1);
    expect(limitarSemanas(4.9)).toBe(4);
  });
});

describe("ciclo com modelo vinculado", () => {
  it("usa os exercícios e grupos do modelo escolhido no dia", () => {
    const modelo = {
      id: "m1",
      nome: "Treino A",
      grupos_musculares: ["Costas"],
      exercicios: [{ nome: "Remada", series: "4", repeticoes: "8" }],
      criado_em: "2026-01-01",
    } as unknown as import("./constantes").ModeloTreino;
    const ciclo = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dia_semana: d,
      tipo: d === 1 ? ("treino" as const) : ("descanso" as const),
      grupos_musculares: ["Peito"] as import("./constantes").GrupoMuscular[],
      foco: "geral" as const,
      ...(d === 1 ? { modelo_id: "m1" } : {}),
    }));
    const r = calcularCiclo("2026-12-14", 1, ciclo, new Set(), [modelo]);
    expect(r.novos).toHaveLength(1);
    expect(r.novos[0]?.exercicios[0]?.nome).toBe("Remada");
    expect(r.novos[0]?.grupos_musculares).toEqual(["Costas"]);
  });
});
