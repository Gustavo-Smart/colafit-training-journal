import { describe, expect, it } from "vitest";
import { GRUPOS_MUSCULARES } from "./constantes";
import {
  PARES,
  SOZINHO,
  TRIOS,
  apelidoDaCombinacao,
  combinacaoAposTrocarPrincipal,
  combinacaoDosGrupos,
  gruposDaCombinacao,
  obterCombinacoesValidas,
  rotuloCombinacao,
  rotuloOpcaoCombinacao,
} from "./combinacoes";

describe("matriz de combinações (RN-03)", () => {
  it("tem 13 pares e 3 trios", () => {
    expect(PARES).toHaveLength(13);
    expect(TRIOS).toHaveLength(3);
  });

  it("todo grupo oferece 'sozinho'", () => {
    for (const g of GRUPOS_MUSCULARES) expect(obterCombinacoesValidas(g)).toContain(SOZINHO);
  });

  it("pares são recíprocos", () => {
    for (const [a, b] of PARES) {
      expect(obterCombinacoesValidas(a)).toContain(b);
      expect(obterCombinacoesValidas(b)).toContain(a);
    }
  });

  it("trios aparecem a partir de qualquer um dos três grupos", () => {
    for (const [a, b, c] of TRIOS) {
      expect(obterCombinacoesValidas(a)).toContain(`${b} + ${c}`);
      expect(obterCombinacoesValidas(b)).toContain(`${a} + ${c}`);
      expect(obterCombinacoesValidas(c)).toContain(`${a} + ${b}`);
    }
  });

  it("converte combinação ↔ grupos", () => {
    expect(gruposDaCombinacao("Peito", SOZINHO)).toEqual(["Peito"]);
    expect(gruposDaCombinacao("Peito", "Ombros + Tríceps")).toEqual(["Peito", "Ombros", "Tríceps"]);
    expect(combinacaoDosGrupos(["Peito", "Ombros", "Tríceps"])).toBe("Ombros + Tríceps");
    expect(combinacaoDosGrupos(["Peito"])).toBe(SOZINHO);
  });
});

describe("reset defensivo", () => {
  it("mantém a combinação quando ainda é válida e volta para 'sozinho' quando não é", () => {
    expect(combinacaoAposTrocarPrincipal("Tríceps", "Peito")).toBe("Peito");
    expect(combinacaoAposTrocarPrincipal("Pernas", "Tríceps")).toBe(SOZINHO);
  });
});

describe("rótulos", () => {
  it("nomeia combinações conhecidas independentemente da ordem", () => {
    expect(apelidoDaCombinacao(["Tríceps", "Bíceps"])).toBe("Dia de braço");
    expect(apelidoDaCombinacao(["Peito", "Ombros", "Tríceps"])).toBe("Push");
    expect(apelidoDaCombinacao(["Tríceps", "Peito", "Ombros"])).toBe("Push");
    expect(apelidoDaCombinacao(["Costas", "Bíceps", "Abdômen"])).toBe("Puxada Completa");
    expect(apelidoDaCombinacao(["Peito", "Costas"])).toBe("Antagonista");
    expect(apelidoDaCombinacao(["Pernas", "Cardio"])).toBeNull();
  });

  it("monta rótulos de opção", () => {
    expect(rotuloCombinacao(["Peito"])).toBe("Peito");
    expect(rotuloOpcaoCombinacao("Peito", SOZINHO)).toBe("Sozinho");
    expect(rotuloOpcaoCombinacao("Peito", "Tríceps")).toBe("Peito + Tríceps");
    expect(rotuloOpcaoCombinacao("Peito", "Ombros + Tríceps")).toBe(
      "Peito + Ombros + Tríceps (Push)",
    );
  });
});
