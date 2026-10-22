import { describe, expect, it } from "vitest";
import {
  finalizar,
  formatarCronometro,
  iniciarSessao,
  lerSessao,
  medir,
  pausar,
  retomar,
} from "./cronometro";

const S = 1000;

describe("cronômetro do treino", () => {
  it("conta o tempo total corrido enquanto treina", () => {
    const s = iniciarSessao(0);
    expect(medir(s, 90 * S)).toMatchObject({
      estado: "treinando",
      total: 90,
      descanso: 0,
      ativo: 90,
    });
  });

  it("ao pausar, o total segue correndo e o descanso começa a contar", () => {
    const s = pausar(iniciarSessao(0), 60 * S);
    expect(medir(s, 100 * S)).toEqual({
      estado: "descansando",
      total: 100,
      descanso: 40,
      descansoAtual: 40,
      ativo: 60,
    });
  });

  it("ao retomar, soma o descanso e zera o descanso atual", () => {
    let s = pausar(iniciarSessao(0), 60 * S);
    s = retomar(s, 90 * S);
    s = pausar(s, 120 * S);
    expect(medir(s, 150 * S)).toMatchObject({
      estado: "descansando",
      total: 150,
      descanso: 60,
      descansoAtual: 30,
      ativo: 90,
    });
    expect(s.pausas).toBe(2);
  });

  it("finalizar encerra a pausa em curso e congela as medidas", () => {
    const s = finalizar(pausar(iniciarSessao(0), 60 * S), 80 * S);
    expect(medir(s, 999 * S)).toEqual({
      estado: "finalizado",
      total: 80,
      descanso: 20,
      descansoAtual: 0,
      ativo: 60,
    });
  });

  it("ignora transições inválidas", () => {
    const rodando = iniciarSessao(0);
    expect(retomar(rodando, 10 * S)).toBe(rodando);
    const pausado = pausar(rodando, 10 * S);
    expect(pausar(pausado, 20 * S)).toBe(pausado);
    const fim = finalizar(rodando, 30 * S);
    expect(pausar(fim, 40 * S)).toBe(fim);
    expect(finalizar(fim, 50 * S)).toBe(fim);
  });

  it("não devolve valores negativos se o relógio voltar", () => {
    expect(medir(iniciarSessao(100 * S), 50 * S).total).toBe(0);
  });
});

describe("formatarCronometro", () => {
  it.each([
    [0, "00:00"],
    [59, "00:59"],
    [65, "01:05"],
    [3599, "59:59"],
    [3600, "1:00:00"],
    [3725, "1:02:05"],
    [-4, "00:00"],
  ])("%d s → %s", (segundos, esperado) => {
    expect(formatarCronometro(segundos)).toBe(esperado);
  });
});

describe("lerSessao", () => {
  it("aceita uma sessão válida e rejeita lixo", () => {
    const s = pausar(iniciarSessao(5), 10);
    expect(lerSessao(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(lerSessao(null)).toBeNull();
    expect(lerSessao({ inicio: "x" })).toBeNull();
    expect(lerSessao({ ...s, fim: undefined })).toBeNull();
  });
});
