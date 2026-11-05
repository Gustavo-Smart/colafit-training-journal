import { describe, expect, it } from "vitest";
import { adicionarDias, inicioDaSemanaSegunda } from "./datas";
import { calcularMascote } from "./mascote";

// 2026-10-22 é quinta-feira; a semana atual vai de 2026-10-19 (segunda) a 2026-10-25 (domingo).
const HOJE = "2026-10-22";
const reg = (...datas: string[]) => datas.map((data) => ({ data }));
/** `n` treinos em dias consecutivos terminando em `fim`. */
const diarios = (n: number, fim = HOJE) =>
  reg(...Array.from({ length: n }, (_, i) => adicionarDias(fim, -i)));

describe("inicioDaSemanaSegunda", () => {
  it("devolve a segunda-feira da semana, inclusive para o domingo", () => {
    expect(inicioDaSemanaSegunda("2026-10-19")).toBe("2026-10-19");
    expect(inicioDaSemanaSegunda("2026-10-22")).toBe("2026-10-19");
    expect(inicioDaSemanaSegunda("2026-10-25")).toBe("2026-10-19");
    expect(inicioDaSemanaSegunda("2026-10-26")).toBe("2026-10-26");
  });
});

describe("calcularMascote", () => {
  it("usuário novo começa Capivarinha, firme e sem sequência", () => {
    const e = calcularMascote([], HOJE);
    expect(e).toMatchObject({
      total: 0,
      forma: 1,
      formaExibida: 1,
      humor: "firme",
      semanasSeguidas: 0,
      pump: 0,
      proximaForma: { nome: "Capivara", faltam: 15 },
    });
  });

  it.each([
    [1, 1],
    [14, 1],
    [15, 2],
    [59, 2],
    [60, 3],
    [150, 3],
  ])("%i treinos acumulados dão a forma %i", (n, forma) => {
    expect(calcularMascote(diarios(n), HOJE).forma).toBe(forma);
  });

  it("conta cada data uma vez e ignora datas futuras", () => {
    const e = calcularMascote(reg("2026-10-20", "2026-10-20", "2026-10-30"), HOJE);
    expect(e.total).toBe(1);
  });

  it("mede o progresso dentro da forma conquistada", () => {
    expect(calcularMascote(diarios(30), HOJE)).toMatchObject({
      progresso: 33,
      proximaForma: { nome: "Capivarão", faltam: 30 },
    });
    expect(calcularMascote(diarios(80), HOJE)).toMatchObject({
      progresso: 100,
      proximaForma: null,
    });
  });

  it("a semana vai de segunda a domingo: o domingo conta para a semana anterior", () => {
    const e = calcularMascote(reg("2026-10-25"), "2026-10-26");
    expect(e).toMatchObject({ diasNaSemana: 0, semanasSeguidas: 1, humor: "firme" });
  });

  it("semana atual em aberto não quebra a sequência", () => {
    const e = calcularMascote(reg("2026-10-14"), "2026-10-19");
    expect(e).toMatchObject({ semanasSeguidas: 1, humor: "firme", diasNaSemana: 0 });
  });

  it("uma semana inteira sem treino deixa o Capivarão seco e ele volta uma forma", () => {
    // 20 treinos em agosto (forma 2) e nada nas semanas de 12/10 e 19/10.
    const e = calcularMascote(diarios(20, "2026-08-20"), HOJE);
    expect(e).toMatchObject({
      forma: 2,
      formaExibida: 1,
      nomeExibido: "Capivarinha",
      humor: "seco",
      semanasSeguidas: 0,
      pump: 0,
    });
  });

  it("um treino na semana atual revive o Capivarão e recomeça a sequência", () => {
    const e = calcularMascote([...diarios(20, "2026-08-20"), ...reg("2026-10-20")], HOJE);
    expect(e).toMatchObject({
      forma: 2,
      formaExibida: 2,
      humor: "firme",
      semanasSeguidas: 1,
      pump: 1,
    });
  });

  it("quatro semanas seguidas acendem as chamas", () => {
    const e = calcularMascote(reg("2026-10-20", "2026-10-13", "2026-10-06", "2026-09-29"), HOJE);
    expect(e).toMatchObject({ semanasSeguidas: 4, humor: "chamas" });
  });

  it("uma semana vazia no meio interrompe a contagem", () => {
    const e = calcularMascote(reg("2026-10-20", "2026-10-06", "2026-09-29"), HOJE);
    expect(e).toMatchObject({ semanasSeguidas: 1, humor: "firme" });
  });

  it("o pump cresce com os dias treinados na semana", () => {
    const pump = (...d: string[]) => calcularMascote(reg(...d), "2026-10-23").pump;
    expect(pump("2026-10-19")).toBe(1);
    expect(pump("2026-10-19", "2026-10-20")).toBe(1);
    expect(pump("2026-10-19", "2026-10-20", "2026-10-21")).toBe(2);
    expect(pump("2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22")).toBe(2);
    expect(pump("2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23")).toBe(3);
  });

  it("marca os dias treinados da semana atual de segunda a domingo", () => {
    const e = calcularMascote(reg("2026-10-19", "2026-10-21"), HOJE);
    expect(e.diasTreinados).toEqual([true, false, true, false, false, false, false]);
  });
});
