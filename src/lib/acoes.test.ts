import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  aplicarCiclo,
  atualizarDiaCiclo,
  excluirModelo,
  excluirRegistro,
  limparRegistros,
  redefinirDadosLocais,
  registrarSeries,
  restaurarRegistro,
  salvarModelo,
  salvarRegistro,
  type EntradaRegistro,
} from "./acoes";
import type { RegistroTreino } from "./dominio/constantes";

const CHAVE = "colafit:v1";
const lerArmazenado = () =>
  JSON.parse(window.localStorage.getItem(CHAVE) ?? "{}") as {
    registros_treino: RegistroTreino[];
    modelos_treino: { id: string; nome: string }[];
  };

const entrada = (data: string, extra: Partial<EntradaRegistro> = {}): EntradaRegistro => ({
  data,
  grupos_musculares: ["Peito"],
  foco: "hipertrofia",
  exercicios: [{ nome: "Supino Reto", series: "4", repeticoes: "10" }],
  observacoes: "",
  ...extra,
});

beforeEach(() => {
  redefinirDadosLocais();
});

describe("salvarRegistro", () => {
  it("cenário 1: descarta linhas em branco e persiste só o exercício válido", async () => {
    const r = await salvarRegistro(
      entrada("2026-10-22", {
        exercicios: [
          { nome: "Supino Reto", series: "4", repeticoes: "10" },
          { nome: "   ", series: "", repeticoes: "" },
        ],
      }),
    );
    expect(r).toEqual({ ok: true });
    const salvos = lerArmazenado().registros_treino;
    expect(salvos).toHaveLength(1);
    expect(salvos[0]?.exercicios).toEqual([{ nome: "Supino Reto", series: "4", repeticoes: "10" }]);
  });

  it("rejeita treino sem nenhum exercício com nome", async () => {
    const r = await salvarRegistro(
      entrada("2026-10-22", { exercicios: [{ nome: " ", series: "", repeticoes: "" }] }),
    );
    expect(r).toEqual({ ok: false, erro: "Informe ao menos um exercício com nome." });
    expect(lerArmazenado().registros_treino).toHaveLength(0);
  });

  it("rejeita data inválida", async () => {
    expect((await salvarRegistro(entrada("2026-02-30"))).ok).toBe(false);
  });

  it("RN-07: salvar na mesma data substitui o registro (upsert) mantendo o id", async () => {
    await salvarRegistro(entrada("2026-10-22"));
    const idInicial = lerArmazenado().registros_treino[0]?.id;
    await salvarRegistro(entrada("2026-10-22", { foco: "forca", observacoes: "  novo  " }));
    const salvos = lerArmazenado().registros_treino;
    expect(salvos).toHaveLength(1);
    expect(salvos[0]).toMatchObject({ id: idInicial, foco: "forca", observacoes: "novo" });
  });

  it("cenário 2: editar trocando a data move o registro", async () => {
    await salvarRegistro(entrada("2026-10-15"));
    const r = await salvarRegistro(entrada("2026-10-16", { dataOriginal: "2026-10-15" }));
    expect(r.ok).toBe(true);
    expect(lerArmazenado().registros_treino.map((x) => x.data)).toEqual(["2026-10-16"]);
  });

  it("RN-08: trocar para uma data já ocupada substitui o treino de destino", async () => {
    await salvarRegistro(entrada("2026-10-15", { foco: "forca" }));
    await salvarRegistro(entrada("2026-10-16", { foco: "geral" }));
    await salvarRegistro(entrada("2026-10-16", { dataOriginal: "2026-10-15", foco: "forca" }));
    const salvos = lerArmazenado().registros_treino;
    expect(salvos).toHaveLength(1);
    expect(salvos[0]).toMatchObject({ data: "2026-10-16", foco: "forca" });
  });

  it("devolve a mensagem padronizada quando o armazenamento falha e mantém os dados anteriores", async () => {
    await salvarRegistro(entrada("2026-10-15"));
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("cota excedida");
    });
    const r = await salvarRegistro(entrada("2026-10-16", { dataOriginal: "2026-10-15" }));
    setItem.mockRestore();
    erro.mockRestore();
    expect(r).toEqual({ ok: false, erro: "Falha de comunicação com o banco de dados local." });
    expect(lerArmazenado().registros_treino.map((x) => x.data)).toEqual(["2026-10-15"]);
  });
});

describe("excluir e limpar", () => {
  it("exclui só a data informada e limpa tudo sob demanda", async () => {
    await salvarRegistro(entrada("2026-10-15"));
    await salvarRegistro(entrada("2026-10-16"));
    await excluirRegistro("2026-10-15");
    expect(lerArmazenado().registros_treino.map((x) => x.data)).toEqual(["2026-10-16"]);
    await limparRegistros();
    expect(lerArmazenado().registros_treino).toEqual([]);
  });

  it("desfaz a exclusão devolvendo o registro intacto, sem sobrescrever uma data reutilizada", async () => {
    await salvarRegistro(entrada("2026-10-15"));
    const original = lerArmazenado().registros_treino[0]!;
    await excluirRegistro("2026-10-15");

    expect(await restaurarRegistro(original)).toEqual({ ok: true });
    expect(lerArmazenado().registros_treino).toEqual([original]);

    // Data já ocupada (ex.: o usuário criou outro treino antes de desfazer): não sobrescreve.
    const r = await restaurarRegistro({ ...original, id: "outro" });
    expect(r.ok).toBe(false);
    expect(lerArmazenado().registros_treino).toEqual([original]);
  });
});

describe("modelos", () => {
  it("cenário 6: cria o modelo com nome aparado e permite excluir", async () => {
    const r = await salvarModelo(
      "  Peito Pesado A ",
      ["Peito"],
      [{ nome: "Supino", series: "4", repeticoes: "6" }],
    );
    expect(r).toEqual({ ok: true });
    const [modelo] = lerArmazenado().modelos_treino;
    expect(modelo?.nome).toBe("Peito Pesado A");
    await excluirModelo(modelo!.id);
    expect(lerArmazenado().modelos_treino).toEqual([]);
  });

  it("valida nome e exercícios", async () => {
    expect(
      (await salvarModelo(" ", ["Peito"], [{ nome: "A", series: "", repeticoes: "" }])).ok,
    ).toBe(false);
    expect(
      (await salvarModelo("X", ["Peito"], [{ nome: " ", series: "", repeticoes: "" }])).ok,
    ).toBe(false);
  });
});

describe("ciclo semanal", () => {
  it("cenário 5: cria os treinos faltantes e preserva o dia já registrado", async () => {
    // padrão inicial: seg Peito+Tríceps, qua Costas+Bíceps, sex Pernas+Abdômen
    for (const d of [0, 1, 2, 3, 4, 5, 6]) {
      await atualizarDiaCiclo({
        dia_semana: d,
        tipo: d === 1 || d === 3 ? "treino" : "descanso",
        grupos_musculares: d === 3 ? ["Costas", "Bíceps"] : ["Peito", "Tríceps"],
        foco: "geral",
      });
    }
    await salvarRegistro(entrada("2026-11-02", { observacoes: "manual" }));

    const r = await aplicarCiclo("2026-11-02", 2);
    expect(r).toEqual({ ok: true, criados: 3, jaExistentes: 1, semModelo: 0 });

    const salvos = lerArmazenado().registros_treino;
    expect(salvos.map((x) => x.data).sort()).toEqual([
      "2026-11-02",
      "2026-11-04",
      "2026-11-09",
      "2026-11-11",
    ]);
    expect(salvos.find((x) => x.data === "2026-11-02")?.observacoes).toBe("manual");
    expect(salvos.find((x) => x.data === "2026-11-04")?.observacoes).toBe(
      "Gerado automaticamente pelo ciclo de treino.",
    );
  });

  it("devolve erro (e não grava nada) para semanas fora do intervalo", async () => {
    const r = await aplicarCiclo("2026-11-02", 27);
    expect(r.ok).toBe(false);
    expect(lerArmazenado().registros_treino).toEqual([]);
  });

  it("rejeita dia da semana inválido", async () => {
    const r = await atualizarDiaCiclo({
      dia_semana: 7,
      tipo: "treino",
      grupos_musculares: ["Peito"],
      foco: "geral",
    });
    expect(r.ok).toBe(false);
  });
});

describe("registrarSeries (cargas por série)", () => {
  const feitas = [
    { carga: 40, repeticoes: 10 },
    { carga: 42.5, repeticoes: 8 },
  ];

  const prepararTreino = async () => {
    await salvarRegistro(
      entrada("2026-12-10", {
        exercicios: [
          { nome: "Supino Reto", series: "3", repeticoes: "10" },
          { nome: "Crucifixo", series: "3", repeticoes: "12" },
        ],
      }),
    );
  };

  it("grava as séries só no exercício indicado e atualiza o carimbo do treino", async () => {
    await prepararTreino();
    const antes = lerArmazenado().registros_treino[0]!;

    expect(await registrarSeries("2026-12-10", 1, feitas)).toEqual({ ok: true });

    const depois = lerArmazenado().registros_treino[0]!;
    expect(depois.exercicios[0]).toEqual({ nome: "Supino Reto", series: "3", repeticoes: "10" });
    expect(depois.exercicios[1]?.series_feitas).toEqual(feitas);
    expect(depois.id).toBe(antes.id);
    expect(depois.atualizado_em >= antes.atualizado_em).toBe(true);
  });

  it("regravar substitui as séries; sem nada informado remove as cargas", async () => {
    await prepararTreino();
    await registrarSeries("2026-12-10", 0, feitas);
    await registrarSeries("2026-12-10", 0, [{ carga: 50, repeticoes: 5 }]);
    expect(lerArmazenado().registros_treino[0]?.exercicios[0]?.series_feitas).toEqual([
      { carga: 50, repeticoes: 5 },
    ]);

    await registrarSeries("2026-12-10", 0, [{ carga: null, repeticoes: null }]);
    expect(lerArmazenado().registros_treino[0]?.exercicios[0]).toEqual({
      nome: "Supino Reto",
      series: "3",
      repeticoes: "10",
    });
  });

  it("normaliza entrada inválida em vez de gravar lixo", async () => {
    await prepararTreino();
    await registrarSeries("2026-12-10", 0, [
      { carga: -5, repeticoes: 10 },
      { carga: 20, repeticoes: Number.NaN },
    ]);
    expect(lerArmazenado().registros_treino[0]?.exercicios[0]?.series_feitas).toEqual([
      { carga: null, repeticoes: 10 },
      { carga: 20, repeticoes: null },
    ]);
  });

  it("treino ou exercício inexistente devolve erro e não grava nada", async () => {
    await prepararTreino();
    const antes = window.localStorage.getItem(CHAVE);
    expect((await registrarSeries("2026-01-01", 0, feitas)).ok).toBe(false);
    expect((await registrarSeries("2026-12-10", 9, feitas)).ok).toBe(false);
    expect((await registrarSeries("2026-12-10", -1, feitas)).ok).toBe(false);
    expect(window.localStorage.getItem(CHAVE)).toBe(antes);
  });

  it("editar o treino depois (salvarRegistro) não apaga as cargas", async () => {
    await prepararTreino();
    await registrarSeries("2026-12-10", 0, feitas);
    const salvo = lerArmazenado().registros_treino[0]!;

    await salvarRegistro(
      entrada("2026-12-10", { exercicios: salvo.exercicios, observacoes: "ombro ok" }),
    );
    const depois = lerArmazenado().registros_treino[0]!;
    expect(depois.exercicios[0]?.series_feitas).toEqual(feitas);
    expect(depois.observacoes).toBe("ombro ok");
  });

  it("modelos guardam só o plano, nunca as cargas", async () => {
    await prepararTreino();
    await registrarSeries("2026-12-10", 0, feitas);
    const salvo = lerArmazenado().registros_treino[0]!;

    await salvarModelo("Peito A", ["Peito"], salvo.exercicios);
    const modelo = lerArmazenado().modelos_treino[0] as unknown as {
      exercicios: Record<string, unknown>[];
    };
    expect(modelo.exercicios[0]).toEqual({ nome: "Supino Reto", series: "3", repeticoes: "10" });
  });
});
