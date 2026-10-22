import { describe, expect, it } from "vitest";
import { estimarDuracaoMinutos, formatarDuracao, parsearTempoRepeticoes } from "./duracao";

describe("parsearTempoRepeticoes", () => {
  it.each([
    ["30s", 30],
    ["2min", 120],
    ["até falha", 42],
    ["Até falha", 42],
    ["10-12", 38.5],
    ["10", 35],
    ["", 35],
    ["xyz", 35],
  ])("interpreta %j como %d s", (texto, esperado) => {
    expect(parsearTempoRepeticoes(texto)).toBe(esperado);
  });

  it("entende faixas com unidade (catálogo curado)", () => {
    expect(parsearTempoRepeticoes("30-45s")).toBe(37.5);
    expect(parsearTempoRepeticoes("15-20min")).toBe(17.5 * 60);
    expect(parsearTempoRepeticoes("25-30min")).toBe(27.5 * 60);
  });

  it("ignora sufixos descritivos depois da quantidade", () => {
    expect(parsearTempoRepeticoes("10 cada lado")).toBe(35);
    expect(parsearTempoRepeticoes("12-15 cada")).toBe(13.5 * 3.5);
    expect(parsearTempoRepeticoes("30s cada")).toBe(30);
  });
});

describe("estimarDuracaoMinutos", () => {
  const ex = (series: string, repeticoes: string, nome = "X") => ({ nome, series, repeticoes });

  it("ignora linhas sem nome e devolve 0 para lista vazia", () => {
    expect(estimarDuracaoMinutos([], "geral")).toBe(0);
    expect(estimarDuracaoMinutos([ex("4", "10", "  ")], "geral")).toBe(0);
  });

  it("aplica piso de 5 min e arredonda para múltiplos de 5", () => {
    expect(estimarDuracaoMinutos([ex("1", "10")], "geral")).toBe(5);
    // 4×35 + 3×75 = 365s ≈ 6,08 min → 5
    expect(estimarDuracaoMinutos([ex("4", "10")], "hipertrofia")).toBe(5);
    // 3×1200 + 2×60 = 3720s ≈ 62 min → 60
    expect(estimarDuracaoMinutos([ex("3", "20min")], "geral")).toBe(60);
  });

  it("soma descanso entre séries (foco) e 90 s entre exercícios", () => {
    // por exercício: 3×35 + 2×60 = 225s; dois exercícios + 90s = 540s = 9 min → 10
    expect(estimarDuracaoMinutos([ex("3", "10", "A"), ex("3", "10", "B")], "geral")).toBe(10);
  });

  it("assume 3 séries quando o campo está vazio ou inválido", () => {
    expect(estimarDuracaoMinutos([ex("", "10")], "geral")).toBe(
      estimarDuracaoMinutos([ex("3", "10")], "geral"),
    );
  });
});

describe("formatarDuracao", () => {
  it("formata minutos e horas", () => {
    expect(formatarDuracao(0)).toBe("—");
    expect(formatarDuracao(45)).toBe("~45 min");
    expect(formatarDuracao(75)).toBe("~1h 15min");
    expect(formatarDuracao(120)).toBe("~2h");
  });
});
