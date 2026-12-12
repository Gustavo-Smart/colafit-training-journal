import { describe, expect, it } from "vitest";
import type { RegistroTreino, SerieFeita } from "./constantes";
import {
  MAX_CARGA_KG,
  MAX_SERIES_REGISTRADAS,
  formatarCarga,
  lerCarga,
  lerRepeticoes,
  maiorCarga,
  normalizarSerie,
  normalizarSeries,
  resumoSerie,
  resumoSeries,
  semSeriesFeitas,
  ultimasSeries,
  volumeKg,
} from "./cargas";

describe("lerCarga", () => {
  it.each([
    ["40", 40],
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["  7 ", 7],
    ["0", 0],
    ["22,555", 22.56],
  ])("%j → %j", (texto, esperado) => {
    expect(lerCarga(texto)).toBe(esperado);
  });

  it.each(["", "  ", "abc", "-5", "1e3", "12,5kg", "1,2,3", String(MAX_CARGA_KG + 1)])(
    "rejeita %j",
    (texto) => {
      expect(lerCarga(texto)).toBeNull();
    },
  );
});

describe("lerRepeticoes", () => {
  it("aceita só inteiros", () => {
    expect(lerRepeticoes("10")).toBe(10);
    expect(lerRepeticoes(" 8 ")).toBe(8);
    expect(lerRepeticoes("0")).toBe(0);
    for (const ruim of ["", "10,5", "-1", "dez", "1000"]) expect(lerRepeticoes(ruim)).toBeNull();
  });
});

describe("normalizarSerie / normalizarSeries", () => {
  it("campos inválidos viram null, sem lançar", () => {
    expect(normalizarSerie({ carga: -3, repeticoes: 2.9 })).toEqual({ carga: null, repeticoes: 2 });
    expect(normalizarSerie({ carga: Number.NaN, repeticoes: Number.POSITIVE_INFINITY })).toEqual({
      carga: null,
      repeticoes: null,
    });
    expect(normalizarSerie(null)).toEqual({ carga: null, repeticoes: null });
    // @ts-expect-error entrada não confiável
    expect(normalizarSerie({ carga: "40", repeticoes: "10" })).toEqual({
      carga: null,
      repeticoes: null,
    });
  });

  it("mantém as posições e descarta só as vazias do fim", () => {
    const r = normalizarSeries([
      { carga: null, repeticoes: null },
      { carga: 40, repeticoes: 10 },
      { carga: null, repeticoes: null },
      { carga: null, repeticoes: null },
    ]);
    expect(r).toEqual([
      { carga: null, repeticoes: null },
      { carga: 40, repeticoes: 10 },
    ]);
  });

  it("nada informado ou entrada que não é lista → undefined", () => {
    expect(normalizarSeries([])).toBeUndefined();
    expect(normalizarSeries([{ carga: null, repeticoes: null }])).toBeUndefined();
    expect(normalizarSeries(undefined)).toBeUndefined();
    // @ts-expect-error entrada não confiável
    expect(normalizarSeries("40")).toBeUndefined();
  });

  it("limita o número de séries", () => {
    const muitas = Array.from({ length: 100 }, () => ({ carga: 10, repeticoes: 10 }));
    expect(normalizarSeries(muitas)).toHaveLength(MAX_SERIES_REGISTRADAS);
  });
});

describe("resumos", () => {
  it("formata carga em pt-BR", () => {
    expect(formatarCarga(12.5)).toBe("12,5 kg");
    expect(formatarCarga(40)).toBe("40 kg");
  });

  it("resumoSerie cobre carga e repetições, só um dos dois, ou nenhum", () => {
    expect(resumoSerie({ carga: 40, repeticoes: 10 })).toBe("40 kg × 10");
    expect(resumoSerie({ carga: 40, repeticoes: null })).toBe("40 kg");
    expect(resumoSerie({ carga: null, repeticoes: 12 })).toBe("× 12");
    expect(resumoSerie({ carga: null, repeticoes: null })).toBe("");
    expect(resumoSerie({ carga: 0, repeticoes: 15 })).toBe("0 kg × 15");
  });

  it("resumoSeries une as séries informadas e pula as vazias", () => {
    const s: SerieFeita[] = [
      { carga: 40, repeticoes: 10 },
      { carga: null, repeticoes: null },
      { carga: 42.5, repeticoes: 8 },
    ];
    expect(resumoSeries(s)).toBe("40 kg × 10 · 42,5 kg × 8");
    expect(resumoSeries(undefined)).toBe("");
  });

  it("volumeKg soma carga × repetições só das séries completas", () => {
    expect(
      volumeKg([
        { carga: 40, repeticoes: 10 },
        { carga: 42.5, repeticoes: 8 },
        { carga: 50, repeticoes: null },
      ]),
    ).toBe(740);
    expect(volumeKg(undefined)).toBe(0);
  });

  it("maiorCarga ignora séries sem carga", () => {
    expect(
      maiorCarga([
        { carga: null, repeticoes: 10 },
        { carga: 30, repeticoes: 10 },
        { carga: 45, repeticoes: 5 },
      ]),
    ).toBe(45);
    expect(maiorCarga([{ carga: null, repeticoes: 10 }])).toBeNull();
  });
});

describe("semSeriesFeitas", () => {
  it("devolve só nome, séries e repetições planejadas", () => {
    expect(
      semSeriesFeitas({
        nome: "Supino reto",
        series: "4",
        repeticoes: "8-12",
        series_feitas: [{ carga: 40, repeticoes: 10 }],
      }),
    ).toEqual({ nome: "Supino reto", series: "4", repeticoes: "8-12" });
  });
});

const registro = (data: string, exercicios: RegistroTreino["exercicios"]): RegistroTreino => ({
  id: data,
  data,
  grupos_musculares: ["Peito"],
  foco: "geral",
  exercicios,
  observacoes: "",
  criado_em: "",
  atualizado_em: "",
});

describe("ultimasSeries", () => {
  const feitas = (carga: number): SerieFeita[] => [{ carga, repeticoes: 10 }];
  const registros = [
    registro("2026-12-01", [
      { nome: "Supino reto", series: "3", repeticoes: "10", series_feitas: feitas(30) },
    ]),
    registro("2026-12-08", [
      { nome: "Supino reto", series: "3", repeticoes: "10", series_feitas: feitas(35) },
    ]),
    registro("2026-12-10", [{ nome: "Supino reto", series: "3", repeticoes: "10" }]),
    registro("2026-12-12", [
      { nome: "Supino reto", series: "3", repeticoes: "10", series_feitas: feitas(99) },
    ]),
  ];

  it("pega o registro mais recente anterior à data, ignorando os sem cargas", () => {
    expect(ultimasSeries(registros, "Supino reto", "2026-12-12")).toEqual({
      data: "2026-12-08",
      series: feitas(35),
    });
  });

  it("não usa o próprio dia nem datas futuras", () => {
    expect(ultimasSeries(registros, "Supino reto", "2026-12-08")?.data).toBe("2026-12-01");
    expect(ultimasSeries(registros, "Supino reto", "2026-12-01")).toBeNull();
  });

  it("compara o nome sem acentos nem maiúsculas", () => {
    const r = [
      registro("2026-12-01", [
        { nome: "Tríceps Francês", series: "3", repeticoes: "10", series_feitas: feitas(12) },
      ]),
    ];
    expect(ultimasSeries(r, "triceps frances", "2026-12-02")?.series).toEqual(feitas(12));
  });

  it("nome vazio ou exercício nunca registrado → null", () => {
    expect(ultimasSeries(registros, "  ", "2026-12-12")).toBeNull();
    expect(ultimasSeries(registros, "Remada", "2026-12-12")).toBeNull();
  });

  it("não altera a lista recebida", () => {
    const copia = [...registros];
    ultimasSeries(registros, "Supino reto", "2026-12-12");
    expect(registros).toEqual(copia);
  });
});
