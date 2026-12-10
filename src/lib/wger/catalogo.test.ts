import { describe, expect, it } from "vitest";
import {
  buscarNoCatalogo,
  grupoDaCategoria,
  montarCatalogo,
  type ExercicioBaseWger,
  type ExercicioWger,
  type TraducaoWger,
} from "./catalogo";

describe("grupoDaCategoria", () => {
  it.each([
    [11, [], "Peito"],
    [12, [], "Costas"],
    [9, [], "Pernas"],
    [14, [], "Pernas"],
    [13, [], "Ombros"],
    [10, [], "Abdômen"],
    [15, [], "Cardio"],
  ] as const)("categoria %i → %s", (categoria, musculos, esperado) => {
    expect(grupoDaCategoria(categoria, [...musculos])).toBe(esperado);
  });

  it("separa Arms em Tríceps (músculo 5) e Bíceps (demais casos)", () => {
    expect(grupoDaCategoria(8, [5])).toBe("Tríceps");
    expect(grupoDaCategoria(8, [1])).toBe("Bíceps");
    expect(grupoDaCategoria(8, [])).toBe("Bíceps");
  });

  it("devolve null para categoria desconhecida", () => {
    expect(grupoDaCategoria(99, [])).toBeNull();
  });
});

const bases: ExercicioBaseWger[] = [
  { id: 1, category: 11, muscles: [4] },
  { id: 2, category: 8, muscles: [5] },
  { id: 3, category: 8, muscles: [1] },
  { id: 4, category: 99, muscles: [] },
  { id: 5, category: 9, muscles: [10] },
];

describe("montarCatalogo", () => {
  it("junta tradução e base, ordena sem acentos e preserva o autor", () => {
    const traducoes: TraducaoWger[] = [
      { name: "Tríceps testa", exercise: 2, license_author: "ana" },
      { name: "Supino reto", exercise: 1, license_author: "bia" },
      { name: "Agachamento", exercise: 5 },
    ];
    expect(montarCatalogo(traducoes, bases)).toEqual([
      { id: 5, nome: "Agachamento", grupo: "Pernas", autor: "wger.de" },
      { id: 1, nome: "Supino reto", grupo: "Peito", autor: "bia" },
      { id: 2, nome: "Tríceps testa", grupo: "Tríceps", autor: "ana" },
    ]);
  });

  it("descarta nome vazio, base ausente, categoria desconhecida e nome repetido", () => {
    const traducoes: TraducaoWger[] = [
      { name: "   ", exercise: 1 },
      { name: "Sem base", exercise: 404 },
      { name: "Categoria estranha", exercise: 4 },
      { name: "Rosca direta", exercise: 3, license_author: "primeiro" },
      { name: "ROSCA  Direta", exercise: 3, license_author: "segundo" },
    ];
    const r = montarCatalogo(traducoes, bases);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ nome: "Rosca direta", autor: "primeiro" });
  });
});

const catalogo: ExercicioWger[] = [
  { id: 1, nome: "Rosca martelo", grupo: "Bíceps", autor: "a" },
  { id: 2, nome: "Supino com martelo", grupo: "Peito", autor: "b" },
  { id: 3, nome: "Elevação lateral", grupo: "Ombros", autor: "c" },
  { id: 4, nome: "Tríceps francês", grupo: "Tríceps", autor: "d" },
];

describe("buscarNoCatalogo", () => {
  it("ignora acentos e maiúsculas", () => {
    expect(buscarNoCatalogo(catalogo, "TRICEPS FRANCES").map((e) => e.id)).toEqual([4]);
    expect(buscarNoCatalogo(catalogo, "elevacao").map((e) => e.id)).toEqual([3]);
  });

  it("exige todas as palavras, em qualquer ordem", () => {
    expect(buscarNoCatalogo(catalogo, "martelo rosca").map((e) => e.id)).toEqual([1]);
  });

  it("coloca primeiro os nomes que começam com o termo", () => {
    const pool: ExercicioWger[] = [
      { id: 10, nome: "Supino com martelo", grupo: "Peito", autor: "x" },
      { id: 11, nome: "Martelo alternado", grupo: "Bíceps", autor: "x" },
    ];
    // "Supino…" vem antes no pool, mas "Martelo…" começa com o termo e sobe
    expect(buscarNoCatalogo(pool, "martelo").map((e) => e.id)).toEqual([11, 10]);
  });

  it("filtra por grupo e respeita o limite", () => {
    expect(buscarNoCatalogo(catalogo, "", { grupo: "Peito" }).map((e) => e.id)).toEqual([2]);
    expect(buscarNoCatalogo(catalogo, "", { limite: 2 })).toHaveLength(2);
  });

  it("termo sem resultado devolve lista vazia", () => {
    expect(buscarNoCatalogo(catalogo, "zzz")).toEqual([]);
  });
});
