import { describe, expect, it } from "vitest";
import { FOCOS, GRUPOS_MUSCULARES, type FocoPadrao, type ModeloTreino } from "./constantes";
import {
  BIBLIOTECA,
  alocarExercicios,
  resolverModeloPersonalizado,
  sanitizarExercicios,
  sugerirExercicios,
} from "./sugestoes";

const FOCOS_PADRAO = FOCOS.filter((f): f is FocoPadrao => f !== "personalizado");
const soma = (n: number[]) => n.reduce((a, b) => a + b, 0);

describe("biblioteca (6 focos × 9 grupos)", () => {
  it("cobre todas as combinações com ao menos 2 exercícios completos", () => {
    expect(FOCOS_PADRAO).toHaveLength(6);
    for (const foco of FOCOS_PADRAO) {
      for (const grupo of GRUPOS_MUSCULARES) {
        const pool = BIBLIOTECA[foco][grupo];
        expect(pool.length, `${foco}/${grupo}`).toBeGreaterThanOrEqual(2);
        for (const e of pool) {
          expect(e.nome.trim()).not.toBe("");
          expect(Number.parseInt(e.series, 10)).toBeGreaterThan(0);
          expect(e.repeticoes.trim()).not.toBe("");
        }
      }
    }
  });
});

describe("alocarExercicios (RN-04)", () => {
  it("1 grupo → 4 exercícios", () => {
    expect(alocarExercicios(["Peito"], "geral")).toEqual([4]);
  });

  it("2 grupos → 6; 3 grupos → 7", () => {
    expect(soma(alocarExercicios(["Peito", "Tríceps"], "geral"))).toBe(6);
    expect(soma(alocarExercicios(["Peito", "Ombros", "Tríceps"], "geral"))).toBe(7);
  });

  it("proporcional ao peso: Costas (3) recebe mais que Bíceps (1)", () => {
    expect(alocarExercicios(["Costas", "Bíceps"], "hipertrofia")).toEqual([4, 2]);
  });

  it("força e mobilidade reduzem o orçamento em 1", () => {
    expect(soma(alocarExercicios(["Peito", "Tríceps"], "forca"))).toBe(5);
    expect(soma(alocarExercicios(["Peito", "Tríceps"], "mobilidade"))).toBe(5);
    expect(soma(alocarExercicios(["Peito", "Ombros", "Tríceps"], "forca"))).toBe(6);
  });

  it("nenhum grupo fica abaixo de 2 em qualquer combinação válida", () => {
    for (const foco of FOCOS) {
      for (const grupos of [
        ["Peito", "Tríceps"],
        ["Pernas", "Ombros", "Abdômen"],
        ["Costas", "Bíceps", "Abdômen"],
        ["Corpo inteiro", "Cardio"],
      ] as const) {
        const qtd = alocarExercicios([...grupos], foco);
        expect(Math.min(...qtd), `${foco}/${grupos.join("+")}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe("sugerirExercicios", () => {
  it("devolve a quantidade alocada por grupo, na ordem informada", () => {
    const lista = sugerirExercicios(["Costas", "Bíceps"], "hipertrofia");
    expect(lista).toHaveLength(6);
    expect(lista.slice(0, 4).map((e) => e.nome)).toEqual(
      BIBLIOTECA.hipertrofia.Costas.slice(0, 4).map((e) => e.nome),
    );
    expect(lista.slice(4).map((e) => e.nome)).toEqual(
      BIBLIOTECA.hipertrofia.Bíceps.slice(0, 2).map((e) => e.nome),
    );
  });

  it("devolve cópias: editar a sugestão não altera a biblioteca", () => {
    const [primeiro] = sugerirExercicios(["Peito"], "geral");
    primeiro!.nome = "alterado";
    expect(BIBLIOTECA.geral.Peito[0]!.nome).not.toBe("alterado");
  });
});

describe("resolverModeloPersonalizado (RN-05)", () => {
  const modelo = (
    id: string,
    criado_em: string,
    grupos: ModeloTreino["grupos_musculares"],
  ): ModeloTreino => ({
    id,
    nome: id,
    grupos_musculares: grupos,
    exercicios: [{ nome: id, series: "3", repeticoes: "10" }],
    criado_em,
  });

  it("usa o modelo mais recente, ignora a ordem dos grupos e informa quantos casaram", () => {
    const r = resolverModeloPersonalizado(
      [
        modelo("a", "2026-01-01", ["Tríceps", "Peito"]),
        modelo("b", "2026-02-01", ["Peito", "Tríceps"]),
      ],
      ["Peito", "Tríceps"],
    );
    expect(r?.total).toBe(2);
    expect(r?.modelo.id).toBe("b");
  });

  it("exige a combinação exata de grupos", () => {
    expect(
      resolverModeloPersonalizado([modelo("a", "2026-01-01", ["Peito", "Tríceps"])], ["Peito"]),
    ).toBeNull();
    expect(resolverModeloPersonalizado([], ["Ombros"])).toBeNull();
  });
});

describe("sanitizarExercicios (RN-09)", () => {
  it("descarta linhas sem nome, aparando espaços e aplicando defaults", () => {
    expect(
      sanitizarExercicios([
        { nome: "  Supino Reto ", series: " 4 ", repeticoes: "10" },
        { nome: "   ", series: "", repeticoes: "" },
        { nome: "Crucifixo", series: "", repeticoes: "" },
      ]),
    ).toEqual([
      { nome: "Supino Reto", series: "4", repeticoes: "10" },
      { nome: "Crucifixo", series: "3", repeticoes: "10" },
    ]);
  });
});
