import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  excluirRegistro,
  limparRegistros,
  observarMudancas,
  obterDados,
  redefinirDadosLocais,
  salvarModelo,
  salvarRegistro,
  type EntradaRegistro,
  type Estado,
} from "../acoes";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "../dominio/constantes";
import { diferencas, juntarFila, lerFila, type Pendencia } from "./fila";
import {
  linhaParaCiclo,
  linhaParaModelo,
  linhaParaRegistro,
  registroParaLinha,
} from "./mapeamento";
import { reconciliar } from "./reconciliar";
import type { RepositorioNuvem } from "./repositorio";
import {
  CHAVE_DONO,
  CHAVE_FILA,
  prepararSaida,
  registrarMudancas,
  sincronizarCom,
} from "./sincronizacao";

// ---------------------------------------------------------------- dados de exemplo

const CICLO: DiaCiclo[] = Array.from({ length: 7 }, (_, i) => ({
  dia_semana: i,
  tipo: "descanso",
  grupos_musculares: ["Peito"],
  foco: "geral",
}));

const registro = (data: string, extra: Partial<RegistroTreino> = {}): RegistroTreino => ({
  id: `id-${data}`,
  data,
  grupos_musculares: ["Peito"],
  foco: "geral",
  exercicios: [{ nome: "Supino", series: "3", repeticoes: "10" }],
  observacoes: "",
  criado_em: "2026-12-01T10:00:00.000Z",
  atualizado_em: "2026-12-01T10:00:00.000Z",
  ...extra,
});

const modelo = (id: string): ModeloTreino => ({
  id,
  nome: `Modelo ${id}`,
  grupos_musculares: ["Costas"],
  exercicios: [{ nome: "Remada", series: "3", repeticoes: "10" }],
  criado_em: "2026-12-01T10:00:00.000Z",
});

const estado = (parcial: Partial<Estado> = {}): Estado => ({
  registros_treino: [],
  modelos_treino: [],
  ciclo_semanal_dias: CICLO,
  ...parcial,
});

const entrada = (data: string): EntradaRegistro => ({
  data,
  grupos_musculares: ["Peito"],
  foco: "geral",
  exercicios: [{ nome: "Supino", series: "3", repeticoes: "10" }],
  observacoes: "",
});

// ---------------------------------------------------------------- fila

describe("diferencas", () => {
  it("não aponta nada quando o estado é o mesmo", () => {
    const a = estado({ registros_treino: [registro("2026-12-01")] });
    expect(diferencas(a, a)).toEqual([]);
  });

  it("aponta treino novo, alterado e apagado (apagar vem primeiro)", () => {
    const antigo = registro("2026-12-01");
    const apagado = registro("2026-12-02");
    const antes = estado({ registros_treino: [antigo, apagado] });
    const depois = estado({
      registros_treino: [{ ...antigo, observacoes: "mudou" }, registro("2026-12-03")],
    });
    expect(diferencas(antes, depois)).toEqual([
      { tipo: "registro", chave: "2026-12-02", op: "apagar" },
      { tipo: "registro", chave: "2026-12-01", op: "salvar" },
      { tipo: "registro", chave: "2026-12-03", op: "salvar" },
    ]);
  });

  it("trocar a data vira apagar a antiga e salvar a nova", () => {
    const antes = estado({ registros_treino: [registro("2026-12-01")] });
    const depois = estado({ registros_treino: [registro("2026-12-05", { id: "id-2026-12-01" })] });
    expect(diferencas(antes, depois).map((p) => `${p.op}:${p.chave}`)).toEqual([
      "apagar:2026-12-01",
      "salvar:2026-12-05",
    ]);
  });

  it("compara o ciclo pelo conteúdo, não pela referência", () => {
    const iguais = estado({ ciclo_semanal_dias: CICLO.map((d) => ({ ...d })) });
    expect(diferencas(estado(), iguais)).toEqual([]);
    const um = CICLO.map((d) =>
      d.dia_semana === 3 ? { ...d, tipo: "treino" as const } : { ...d },
    );
    expect(diferencas(estado(), estado({ ciclo_semanal_dias: um }))).toEqual([
      { tipo: "ciclo", chave: "3", op: "salvar" },
    ]);
  });
});

describe("juntarFila / lerFila", () => {
  it("para a mesma linha vale a última operação", () => {
    const fila = juntarFila(
      [{ tipo: "registro", chave: "2026-12-01", op: "salvar" }],
      [{ tipo: "registro", chave: "2026-12-01", op: "apagar" }],
    );
    expect(fila).toEqual([{ tipo: "registro", chave: "2026-12-01", op: "apagar" }]);
  });

  it("ignora conteúdo inválido guardado no aparelho", () => {
    expect(lerFila("isto não é json")).toEqual([]);
    expect(lerFila('{"a":1}')).toEqual([]);
    expect(
      lerFila(
        JSON.stringify([
          { tipo: "registro", chave: "2026-12-01", op: "salvar" },
          { tipo: "outro", chave: "x", op: "salvar" },
          { tipo: "modelo", chave: 5, op: "salvar" },
          null,
        ]),
      ),
    ).toEqual([{ tipo: "registro", chave: "2026-12-01", op: "salvar" }]);
  });
});

// ---------------------------------------------------------------- reconciliação

describe("reconciliar", () => {
  it("primeira vez: junta aparelho e nuvem, e sobe o que só existe no aparelho", () => {
    const { estado: novo, enviar } = reconciliar({
      local: estado({ registros_treino: [registro("2026-12-01")], modelos_treino: [modelo("m1")] }),
      remoto: estado({ registros_treino: [registro("2026-12-02")], ciclo_semanal_dias: CICLO }),
      fila: [],
      primeiraSincronizacao: true,
    });
    expect(novo.registros_treino.map((r) => r.data).sort()).toEqual(["2026-12-01", "2026-12-02"]);
    expect(novo.modelos_treino).toHaveLength(1);
    expect(enviar).toEqual(
      expect.arrayContaining([
        { tipo: "registro", chave: "2026-12-01", op: "salvar" },
        { tipo: "modelo", chave: "m1", op: "salvar" },
      ]),
    );
    // O ciclo já existe na nuvem: não é reenviado.
    expect(enviar.some((p) => p.tipo === "ciclo")).toBe(false);
  });

  it("primeira vez, mesma data: vence o treino mais recente", () => {
    const velho = registro("2026-12-01", {
      observacoes: "do aparelho",
      atualizado_em: "2026-12-01T08:00:00.000Z",
    });
    const novo = registro("2026-12-01", {
      observacoes: "da nuvem",
      atualizado_em: "2026-12-01T09:00:00.000Z",
    });
    const r = reconciliar({
      local: estado({ registros_treino: [velho] }),
      remoto: estado({ registros_treino: [novo] }),
      fila: [],
      primeiraSincronizacao: true,
    });
    expect(r.estado.registros_treino[0]?.observacoes).toBe("da nuvem");
    expect(r.enviar.some((p) => p.tipo === "registro")).toBe(false);
  });

  it("alteração pendente no aparelho vence a nuvem", () => {
    const r = reconciliar({
      local: estado({ registros_treino: [registro("2026-12-01", { observacoes: "novo" })] }),
      remoto: estado({ registros_treino: [registro("2026-12-01", { observacoes: "velho" })] }),
      fila: [{ tipo: "registro", chave: "2026-12-01", op: "salvar" }],
      primeiraSincronizacao: false,
    });
    expect(r.estado.registros_treino[0]?.observacoes).toBe("novo");
    expect(r.enviar).toContainEqual({ tipo: "registro", chave: "2026-12-01", op: "salvar" });
  });

  it("sem pendência, o que sumiu da nuvem foi apagado em outro aparelho", () => {
    const r = reconciliar({
      local: estado({ registros_treino: [registro("2026-12-01")], modelos_treino: [modelo("m1")] }),
      remoto: estado(),
      fila: [],
      primeiraSincronizacao: false,
    });
    expect(r.estado.registros_treino).toEqual([]);
    expect(r.estado.modelos_treino).toEqual([]);
    expect(r.enviar.filter((p) => p.tipo !== "ciclo")).toEqual([]);
  });

  it("exclusão pendente não é desfeita pela nuvem", () => {
    const r = reconciliar({
      local: estado(),
      remoto: estado({ registros_treino: [registro("2026-12-01")] }),
      fila: [{ tipo: "registro", chave: "2026-12-01", op: "apagar" }],
      primeiraSincronizacao: false,
    });
    expect(r.estado.registros_treino).toEqual([]);
    expect(r.enviar).toContainEqual({ tipo: "registro", chave: "2026-12-01", op: "apagar" });
  });
});

// ---------------------------------------------------------------- mapeamento

describe("mapeamento", () => {
  it("ida e volta de um treino preserva tudo, e a data do banco vira ISO", () => {
    const r = registro("2026-12-01");
    const linha = { ...registroParaLinha(r, "u1"), atualizado_em: "2026-12-01T10:00:00+00:00" };
    expect(linhaParaRegistro(linha)).toEqual(r);
  });

  it("descarta linhas fora do formato em vez de quebrar", () => {
    expect(linhaParaRegistro({ data: "ontem", id: "x" })).toBeNull();
    expect(linhaParaModelo({ id: "m", nome: "x", grupos_musculares: ["Inexistente"] })).toBeNull();
    expect(linhaParaCiclo({ dia_semana: 9, tipo: "treino" })).toBeNull();
  });
});

// ---------------------------------------------------------------- motor, com um "banco" em memória

/** Banco falso com uma região por usuário: faz o papel da regra de acesso (RLS) do banco real. */
function criarBancoFalso() {
  const donos = new Map<string, Estado>();
  const doDono = (u: string) => {
    if (!donos.has(u)) donos.set(u, estado({ ciclo_semanal_dias: [] }));
    return donos.get(u)!;
  };
  const repoDe = (usuario: string, falhar = { ligado: false }): RepositorioNuvem => {
    const checar = () => {
      if (falhar.ligado) throw new Error("rede caiu");
    };
    return {
      async baixar() {
        checar();
        const d = doDono(usuario);
        return structuredClone(d);
      },
      async salvarRegistros(_u, itens) {
        checar();
        const d = doDono(usuario);
        for (const r of itens) {
          d.registros_treino = [
            ...d.registros_treino.filter((x) => x.data !== r.data),
            structuredClone(r),
          ];
        }
      },
      async apagarRegistros(_u, datas) {
        checar();
        const d = doDono(usuario);
        d.registros_treino = d.registros_treino.filter((r) => !datas.includes(r.data));
      },
      async salvarModelos(_u, itens) {
        checar();
        const d = doDono(usuario);
        for (const m of itens) {
          d.modelos_treino = [...d.modelos_treino.filter((x) => x.id !== m.id), structuredClone(m)];
        }
      },
      async apagarModelos(_u, ids) {
        checar();
        const d = doDono(usuario);
        d.modelos_treino = d.modelos_treino.filter((m) => !ids.includes(m.id));
      },
      async salvarCiclo(_u, itens) {
        checar();
        const d = doDono(usuario);
        for (const c of itens) {
          d.ciclo_semanal_dias = [
            ...d.ciclo_semanal_dias.filter((x) => x.dia_semana !== c.dia_semana),
            structuredClone(c),
          ];
        }
      },
    };
  };
  return { doDono, repoDe };
}

let desligar: (() => void) | undefined;

beforeEach(() => {
  window.localStorage.clear();
  redefinirDadosLocais();
  desligar = observarMudancas((m) => registrarMudancas(m));
});

afterEach(() => desligar?.());

describe("sincronizarCom", () => {
  it("sobe os treinos do aparelho na primeira vez e marca o dono", async () => {
    const banco = criarBancoFalso();
    await salvarRegistro(entrada("2026-12-01"));
    await salvarModelo("Peito A", ["Peito"], [{ nome: "Supino", series: "3", repeticoes: "10" }]);

    const r = await sincronizarCom(banco.repoDe("ana"), "ana", { baixar: true });

    expect(r).toEqual({ ok: true, pendentes: 0 });
    expect(banco.doDono("ana").registros_treino.map((x) => x.data)).toEqual(["2026-12-01"]);
    expect(banco.doDono("ana").modelos_treino).toHaveLength(1);
    expect(window.localStorage.getItem(CHAVE_DONO)).toBe("ana");
    expect(window.localStorage.getItem(CHAVE_FILA)).toBeNull();
  });

  it("alteração e exclusão sobem depois (só enviar, sem baixar)", async () => {
    const banco = criarBancoFalso();
    const repo = banco.repoDe("ana");
    await salvarRegistro(entrada("2026-12-01"));
    await salvarRegistro(entrada("2026-12-02"));
    await sincronizarCom(repo, "ana", { baixar: true });

    await salvarRegistro({ ...entrada("2026-12-01"), observacoes: "ajustei a carga" });
    await excluirRegistro("2026-12-02");
    expect(lerFila(window.localStorage.getItem(CHAVE_FILA))).toHaveLength(2);

    await sincronizarCom(repo, "ana", { baixar: false });
    expect(banco.doDono("ana").registros_treino.map((x) => [x.data, x.observacoes])).toEqual([
      ["2026-12-01", "ajustei a carga"],
    ]);
  });

  it("sem internet a fila guarda tudo e a próxima tentativa envia", async () => {
    const banco = criarBancoFalso();
    const falha = { ligado: false };
    const repo = banco.repoDe("ana", falha);
    await sincronizarCom(repo, "ana", { baixar: true });

    await salvarRegistro(entrada("2026-12-03"));
    falha.ligado = true;
    const r = await sincronizarCom(repo, "ana", { baixar: false });
    expect(r.ok).toBe(false);
    expect(banco.doDono("ana").registros_treino).toEqual([]);
    expect(lerFila(window.localStorage.getItem(CHAVE_FILA))).toHaveLength(1);

    falha.ligado = false;
    expect(await sincronizarCom(repo, "ana", { baixar: false })).toEqual({
      ok: true,
      pendentes: 0,
    });
    expect(banco.doDono("ana").registros_treino).toHaveLength(1);
  });

  it("falha ao baixar não apaga nada do aparelho", async () => {
    const banco = criarBancoFalso();
    await salvarRegistro(entrada("2026-12-01"));
    const falha = { ligado: true };
    const r = await sincronizarCom(banco.repoDe("ana", falha), "ana", { baixar: true });
    expect(r.ok).toBe(false);
    expect(obterDados().registros_treino).toHaveLength(1);
  });

  it("duas contas no mesmo aparelho: uma não vê o dado da outra", async () => {
    const banco = criarBancoFalso();
    await salvarRegistro({ ...entrada("2026-12-01"), observacoes: "segredo da Ana" });
    await sincronizarCom(banco.repoDe("ana"), "ana", { baixar: true });

    // Bia entra no mesmo aparelho.
    await sincronizarCom(banco.repoDe("bia"), "bia", { baixar: true });
    expect(obterDados().registros_treino).toEqual([]);
    expect(JSON.stringify(banco.doDono("bia"))).not.toContain("segredo da Ana");

    await salvarRegistro({ ...entrada("2026-12-05"), observacoes: "da Bia" });
    await sincronizarCom(banco.repoDe("bia"), "bia", { baixar: false });

    // Ana volta: vê só o dela.
    await sincronizarCom(banco.repoDe("ana"), "ana", { baixar: true });
    expect(obterDados().registros_treino.map((r) => r.observacoes)).toEqual(["segredo da Ana"]);
    expect(banco.doDono("ana").registros_treino).toHaveLength(1);
  });

  it("apagar todo o histórico sobe como exclusão de cada treino", async () => {
    const banco = criarBancoFalso();
    const repo = banco.repoDe("ana");
    await salvarRegistro(entrada("2026-12-01"));
    await salvarRegistro(entrada("2026-12-02"));
    await sincronizarCom(repo, "ana", { baixar: true });
    await limparRegistros();
    await sincronizarCom(repo, "ana", { baixar: false });
    expect(banco.doDono("ana").registros_treino).toEqual([]);
  });

  it("uma alteração feita durante o envio não se perde", async () => {
    const banco = criarBancoFalso();
    const base = banco.repoDe("ana");
    await sincronizarCom(base, "ana", { baixar: true });
    await salvarRegistro(entrada("2026-12-01"));

    const repo: RepositorioNuvem = {
      ...base,
      async salvarRegistros(u, itens) {
        // O usuário mexe no mesmo treino no meio do envio.
        await salvarRegistro({ ...entrada("2026-12-01"), observacoes: "mudou no meio" });
        await base.salvarRegistros(u, itens);
      },
    };
    await sincronizarCom(repo, "ana", { baixar: false });
    expect(lerFila(window.localStorage.getItem(CHAVE_FILA))).toEqual<Pendencia[]>([
      { tipo: "registro", chave: "2026-12-01", op: "salvar" },
    ]);

    await sincronizarCom(base, "ana", { baixar: false });
    expect(banco.doDono("ana").registros_treino[0]?.observacoes).toBe("mudou no meio");
  });
});

describe("prepararSaida", () => {
  it("tudo na nuvem: limpa o aparelho", async () => {
    const banco = criarBancoFalso();
    await salvarRegistro(entrada("2026-12-01"));
    await sincronizarCom(banco.repoDe("ana"), "ana", { baixar: true });

    expect(await prepararSaida()).toEqual({ limpou: true });
    expect(obterDados().registros_treino).toEqual([]);
    expect(window.localStorage.getItem(CHAVE_DONO)).toBeNull();
  });

  it("com alteração sem subir: não apaga nada do aparelho", async () => {
    const banco = criarBancoFalso();
    await sincronizarCom(banco.repoDe("ana"), "ana", { baixar: true });
    await salvarRegistro(entrada("2026-12-02"));

    expect(await prepararSaida()).toEqual({ limpou: false });
    expect(obterDados().registros_treino).toHaveLength(1);
  });

  it("nunca sincronizou: não apaga treinos que podem não estar na nuvem", async () => {
    window.localStorage.removeItem(CHAVE_FILA);
    await salvarRegistro(entrada("2026-12-03"));
    window.localStorage.removeItem(CHAVE_FILA);

    expect(await prepararSaida()).toEqual({ limpou: false });
    expect(obterDados().registros_treino).toHaveLength(1);
  });
});
