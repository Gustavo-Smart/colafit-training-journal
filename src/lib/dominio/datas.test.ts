import { describe, expect, it } from "vitest";
import {
  adicionarDias,
  diasNoMes,
  formatarDataExtenso,
  formatarDataPtBr,
  inicioDaSemana,
  obterDataHojeLocal,
  obterDiaSemanaIndice,
  validarDataIso,
} from "./datas";

describe("datas locais (RN-13)", () => {
  it("formata em pt-BR", () => {
    expect(formatarDataPtBr("2026-10-22")).toBe("22/10/2026");
    expect(formatarDataExtenso("2026-10-22")).toBe("22 de outubro de 2026");
    expect(formatarDataExtenso("2026-03-01")).toBe("1 de março de 2026");
  });

  it("calcula o dia da semana (0 = domingo)", () => {
    expect(obterDiaSemanaIndice("2026-10-22")).toBe(4);
    expect(obterDiaSemanaIndice("2026-11-01")).toBe(0);
    expect(obterDiaSemanaIndice("2026-11-02")).toBe(1);
  });

  it("valida o formato ISO e datas reais", () => {
    expect(validarDataIso("2026-10-22")).toBe(true);
    expect(validarDataIso("2024-02-29")).toBe(true);
    expect(validarDataIso("2026-02-29")).toBe(false);
    expect(validarDataIso("2026-02-30")).toBe(false);
    expect(validarDataIso("2026-13-01")).toBe(false);
    expect(validarDataIso("22/10/2026")).toBe(false);
    expect(validarDataIso("2026-1-5")).toBe(false);
    expect(validarDataIso("")).toBe(false);
  });

  it("soma dias atravessando ano bissexto e virada de ano", () => {
    expect(adicionarDias("2024-02-28", 1)).toBe("2024-02-29");
    expect(adicionarDias("2024-02-29", 1)).toBe("2024-03-01");
    expect(adicionarDias("2026-02-28", 1)).toBe("2026-03-01");
    expect(adicionarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(adicionarDias("2027-01-01", -1)).toBe("2026-12-31");
    expect(adicionarDias("2026-11-02", 7 * 26)).toBe("2027-05-03");
  });

  it("acha o domingo que abre a semana, inclusive na virada de mês/ano", () => {
    expect(inicioDaSemana("2026-10-22")).toBe("2026-10-18");
    expect(inicioDaSemana("2026-10-18")).toBe("2026-10-18");
    expect(inicioDaSemana("2026-11-01")).toBe("2026-11-01");
    expect(inicioDaSemana("2027-01-01")).toBe("2026-12-27");
  });

  it("não sofre deslocamento de fuso (usa componentes locais)", () => {
    // 23:30 no horário local ainda é o mesmo dia, mesmo que em UTC já seja o dia seguinte.
    expect(obterDataHojeLocal(new Date(2026, 9, 22, 23, 30))).toBe("2026-10-22");
    expect(obterDataHojeLocal(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01");
  });

  it("conhece o tamanho dos meses", () => {
    expect(diasNoMes(2024, 2)).toBe(29);
    expect(diasNoMes(2026, 2)).toBe(28);
    expect(diasNoMes(2026, 10)).toBe(31);
  });
});
