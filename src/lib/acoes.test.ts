import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  aplicarCiclo,
  atualizarDiaCiclo,
  excluirModelo,
  excluirRegistro,
  limparRegistros,
  redefinirDadosLocais,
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
