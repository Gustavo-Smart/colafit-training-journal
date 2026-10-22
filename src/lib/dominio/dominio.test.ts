import { describe, expect, it } from "vitest";
import { estimarDuracaoMinutos, formatarDuracao, parsearTempoRepeticoes } from "./duracao";
import { obterCombinacoesValidas } from "./combinacoes";
import { alocarExercicios, resolverModeloPersonalizado, sanitizarExercicios } from "./sugestoes";
import { adicionarDias, obterDiaSemanaIndice, validarDataIso } from "./datas";
import { calcularCiclo } from "../acoes";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "./constantes";

describe("duração", () => {
  it("interpreta repetições", () => {
    expect(parsearTempoRepeticoes("30s")).toBe(30);
    expect(parsearTempoRepeticoes("2min")).toBe(120);
    expect(parsearTempoRepeticoes("até falha")).toBe(42);
    expect(parsearTempoRepeticoes("10-12")).toBe(38.5);
    expect(parsearTempoRepeticoes("10")).toBe(35);
    expect(parsearTempoRepeticoes("xyz")).toBe(35);
  });
  it("arredonda para múltiplos de 5 com piso 5", () => {
    expect(estimarDuracaoMinutos([{ nome: "A", series: "1", repeticoes: "10" }], "geral")).toBe(5);
    // 4×35 + 3×75 = 365s ≈ 6,08 min → 5
    expect(estimarDuracaoMinutos([{ nome: "Supino", series: "4", repeticoes: "10" }], "hipertrofia")).toBe(5);
    expect(estimarDuracaoMinutos([{ nome: " ", series: "4", repeticoes: "10" }], "geral")).toBe(0);
    expect(formatarDuracao(75)).toBe("~1h 15min");
    expect(formatarDuracao(45)).toBe("~45 min");
  });
});

describe("combinações", () => {
  it("são recíprocas e incluem trios e sozinho", () => {
    expect(obterCombinacoesValidas("Tríceps")).toEqual(
      expect.arrayContaining(["Peito", "Bíceps", "Costas", "Peito + Ombros", "sozinho"]),
    );
  });
});

describe("alocação", () => {
  it("respeita orçamento e piso", () => {
    expect(alocarExercicios(["Peito"], "geral")).toEqual([4]);
    expect(alocarExercicios(["Costas", "Bíceps"], "hipertrofia")).toEqual([4, 2]);
    expect(alocarExercicios(["Peito", "Ombros", "Tríceps"], "geral").reduce((a, b) => a + b)).toBe(7);
    expect(alocarExercicios(["Peito", "Tríceps"], "forca").reduce((a, b) => a + b)).toBe(5);
  });
  it("personalizado usa modelo mais recente ignorando ordem", () => {
    const m = (id: string, criado_em: string): ModeloTreino => ({
      id, nome: id, grupos_musculares: ["Tríceps", "Peito"], exercicios: [{ nome: id, series: "3", repeticoes: "10" }], criado_em,
    });
    const r = resolverModeloPersonalizado([m("a", "2026-01-01"), m("b", "2026-02-01")], ["Peito", "Tríceps"]);
    expect(r?.total).toBe(2);
    expect(r?.modelo.id).toBe("b");
    expect(resolverModeloPersonalizado([], ["Peito"])).toBeNull();
  });
  it("descarta linhas sem nome", () => {
    expect(sanitizarExercicios([{ nome: "Supino Reto", series: "4", repeticoes: "10" }, { nome: "   ", series: "", repeticoes: "" }])).toHaveLength(1);
  });
});

describe("datas", () => {
  it("opera sem fuso", () => {
    expect(adicionarDias("2026-02-28", 1)).toBe("2026-03-01");
    expect(obterDiaSemanaIndice("2026-10-22")).toBe(4);
    expect(validarDataIso("2026-02-30")).toBe(false);
  });
});

describe("ciclo", () => {
  const ciclo: DiaCiclo[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    dia_semana: d, tipo: d === 1 ? "treino" : "descanso", grupos_musculares: ["Peito"], foco: "geral",
  }));
  it("não sobrescreve dias existentes", () => {
    const existente = { data: "2026-10-26" } as RegistroTreino; // segunda
    const r = calcularCiclo("2026-10-26", 2, ciclo, [existente], []);
    expect(r).toMatchObject({ ok: true, criados: 1, jaExistentes: 1, semModelo: 0 });
  });
  it("valida semanas e dias de treino", () => {
    expect(calcularCiclo("2026-10-26", 27, ciclo, [], []).ok).toBe(false);
    expect(calcularCiclo("2026-10-26", 4, ciclo.map((d) => ({ ...d, tipo: "descanso" as const })), [], []).erro).toMatch(/ao menos um dia/);
  });
});
