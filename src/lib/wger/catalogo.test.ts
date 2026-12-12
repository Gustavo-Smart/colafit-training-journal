import { describe, expect, it } from "vitest";
import {
  NOMES_EQUIPAMENTO,
  buscarNoCatalogo,
  grupoDaCategoria,
  htmlParaPassos,
  montarCatalogo,
  type ExercicioBaseWger,
  type ExercicioWger,
  type ImagemWger,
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
      {
        id: 5,
        nome: "Agachamento",
        grupo: "Pernas",
        autor: "wger.de",
        musculos: ["Quadríceps"],
        secundarios: [],
        equipamentos: [],
      },
      {
        id: 1,
        nome: "Supino reto",
        grupo: "Peito",
        autor: "bia",
        musculos: ["Peitoral"],
        secundarios: [],
        equipamentos: [],
      },
      {
        id: 2,
        nome: "Tríceps testa",
        grupo: "Tríceps",
        autor: "ana",
        musculos: ["Tríceps"],
        secundarios: [],
        equipamentos: [],
      },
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

  it("traduz músculos principais/secundários e equipamentos, ignorando ids desconhecidos", () => {
    const [e] = montarCatalogo(
      [{ name: "Rosca martelo", exercise: 3 }],
      [
        {
          id: 3,
          category: 8,
          muscles: [1, 13, 999],
          muscles_secondary: [2, 2],
          equipment: [3, 777],
        },
      ],
    );
    expect(e?.musculos).toEqual(["Bíceps", "Braquial"]);
    expect(e?.secundarios).toEqual(["Ombros"]);
    expect(e?.equipamentos).toEqual(["Halteres"]);
  });

  it("não inclui miniatura nem passos quando não há dados", () => {
    const [e] = montarCatalogo([{ name: "Supino reto", exercise: 1 }], bases);
    expect(e).not.toHaveProperty("miniatura");
    expect(e).not.toHaveProperty("passos");
  });

  it("converte a descrição HTML em passos de texto puro", () => {
    const [e] = montarCatalogo(
      [
        {
          name: "Supino reto",
          exercise: 1,
          description: "<ol><li>Deite no banco.</li><li>Empurre.</li></ol>",
        },
      ],
      bases,
    );
    expect(e?.passos).toEqual(["Deite no banco.", "Empurre."]);
  });

  describe("miniaturas", () => {
    const traducoes: TraducaoWger[] = [{ name: "Supino reto", exercise: 1 }];
    const origem = "https://wger.de";
    const img = (p: Partial<ImagemWger> & { exercise: number }): ImagemWger => ({
      image: "https://wger.de/media/a.png",
      thumbnails: { small: "https://wger.de/media/a.png.200x200.png" },
      ...p,
    });

    it("usa a miniatura pequena e prefere a imagem principal", () => {
      const imagens = [
        img({ exercise: 1, thumbnails: { small: "https://wger.de/media/segunda.200.png" } }),
        img({
          exercise: 1,
          is_main: true,
          thumbnails: { small: "https://wger.de/media/principal.200.png" },
        }),
      ];
      const [e] = montarCatalogo(traducoes, bases, imagens, { origemImagens: origem });
      expect(e?.miniatura).toBe("https://wger.de/media/principal.200.png");
    });

    it("cai na imagem original quando não há miniatura", () => {
      const [e] = montarCatalogo(
        traducoes,
        bases,
        [img({ exercise: 1, thumbnails: null, image: "https://wger.de/media/x.png" })],
        { origemImagens: origem },
      );
      expect(e?.miniatura).toBe("https://wger.de/media/x.png");
    });

    it("recusa imagem de outro host ou com protocolo inseguro", () => {
      const imagens = [
        img({ exercise: 1, thumbnails: { small: "https://intruso.example.com/a.png" } }),
        img({ exercise: 1, thumbnails: { small: "http://wger.de/media/a.png" } }),
        img({ exercise: 1, thumbnails: { small: "javascript:alert(1)" } }),
      ];
      const [e] = montarCatalogo(traducoes, bases, imagens, { origemImagens: origem });
      expect(e).not.toHaveProperty("miniatura");
    });
  });
});

describe("htmlParaPassos", () => {
  it("vira uma linha por item, sem tags, e decodifica entidades", () => {
    const html =
      "<p>Segure a barra &amp; respire.</p><ul><li>Desça &lt;devagar&gt;</li><li>Suba</li></ul>";
    expect(htmlParaPassos(html)).toEqual(["Segure a barra & respire.", "Desça <devagar>", "Suba"]);
  });

  it("nunca devolve tags nem scripts como HTML", () => {
    const passos = htmlParaPassos("<p>Oi<script>alert(1)</script><img src=x onerror=alert(2)></p>");
    expect(passos.join(" ")).not.toMatch(/<|>/);
  });

  it("decodifica entidades numéricas e ignora as inválidas", () => {
    expect(htmlParaPassos("<p>a&#39;b &#x41; &#99999999999; &desconhecida;</p>")).toEqual([
      "a'b A",
    ]);
  });

  it("vazio, nulo e só tags devolvem lista vazia", () => {
    expect(htmlParaPassos(null)).toEqual([]);
    expect(htmlParaPassos("")).toEqual([]);
    expect(htmlParaPassos("<p> </p><br>")).toEqual([]);
  });

  it("limita passos e caracteres, truncando com reticências", () => {
    const html = Array.from({ length: 10 }, (_, i) => `<li>passo ${i + 1}</li>`).join("");
    expect(htmlParaPassos(html, { maxPassos: 3 })).toHaveLength(3);

    const longo = htmlParaPassos(`<p>${"palavra ".repeat(200)}</p>`, { maxCaracteres: 50 });
    expect(longo).toHaveLength(1);
    expect(longo[0]!.length).toBeLessThanOrEqual(50);
    expect(longo[0]!.endsWith("…")).toBe(true);
  });
});

const ex = (p: Partial<ExercicioWger> & Pick<ExercicioWger, "id" | "nome" | "grupo">) =>
  ({ autor: "x", musculos: [], secundarios: [], equipamentos: [], ...p }) satisfies ExercicioWger;

const catalogo: ExercicioWger[] = [
  ex({ id: 1, nome: "Rosca martelo", grupo: "Bíceps", equipamentos: ["Halteres"] }),
  ex({ id: 2, nome: "Supino com martelo", grupo: "Peito", equipamentos: ["Barra", "Banco"] }),
  ex({ id: 3, nome: "Elevação lateral", grupo: "Ombros", equipamentos: ["Halteres"] }),
  ex({ id: 4, nome: "Tríceps francês", grupo: "Tríceps", equipamentos: ["Polia"] }),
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
    const pool = [
      ex({ id: 10, nome: "Supino com martelo", grupo: "Peito" }),
      ex({ id: 11, nome: "Martelo alternado", grupo: "Bíceps" }),
    ];
    // "Supino…" vem antes no pool, mas "Martelo…" começa com o termo e sobe
    expect(buscarNoCatalogo(pool, "martelo").map((e) => e.id)).toEqual([11, 10]);
  });

  it("filtra por grupo e respeita o limite", () => {
    expect(buscarNoCatalogo(catalogo, "", { grupo: "Peito" }).map((e) => e.id)).toEqual([2]);
    expect(buscarNoCatalogo(catalogo, "", { limite: 2 })).toHaveLength(2);
  });

  it("filtra por equipamento, sozinho ou junto com grupo e texto", () => {
    expect(buscarNoCatalogo(catalogo, "", { equipamento: "Halteres" }).map((e) => e.id)).toEqual([
      1, 3,
    ]);
    expect(
      buscarNoCatalogo(catalogo, "martelo", { equipamento: "Halteres", grupo: "Bíceps" }).map(
        (e) => e.id,
      ),
    ).toEqual([1]);
    expect(buscarNoCatalogo(catalogo, "", { equipamento: "Kettlebell" })).toEqual([]);
  });

  it("termo sem resultado devolve lista vazia", () => {
    expect(buscarNoCatalogo(catalogo, "zzz")).toEqual([]);
  });
});

describe("NOMES_EQUIPAMENTO", () => {
  it("lista os equipamentos em português, sem repetição e em ordem alfabética", () => {
    expect(new Set(NOMES_EQUIPAMENTO).size).toBe(NOMES_EQUIPAMENTO.length);
    expect(NOMES_EQUIPAMENTO).toContain("Halteres");
    expect(NOMES_EQUIPAMENTO).toEqual(
      [...NOMES_EQUIPAMENTO].sort((a, b) => a.localeCompare(b, "pt-BR")),
    );
  });
});
