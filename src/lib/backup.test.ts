import { describe, expect, it } from "vitest";

import type { Estado } from "./acoes";
import {
  LIMITE_BYTES_BACKUP,
  lerBackup,
  mesclarBackup,
  montarBackup,
  nomeArquivoBackup,
  resumoEmTexto,
} from "./backup";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "./dominio/constantes";

const ciclo: DiaCiclo[] = Array.from({ length: 7 }, (_, i) => ({
  dia_semana: i,
  tipo: i % 2 ? "treino" : "descanso",
  grupos_musculares: ["Peito"],
  foco: "geral",
}));

const registro = (data: string, atualizado: string, nome = "Supino"): RegistroTreino => ({
  id: `id-${data}`,
  data,
  grupos_musculares: ["Peito"],
  foco: "geral",
  exercicios: [{ nome, series: "3", repeticoes: "10" }],
  observacoes: "",
  criado_em: "2026-01-01T00:00:00.000Z",
  atualizado_em: atualizado,
});

const modelo = (id: string): ModeloTreino => ({
  id,
  nome: `Modelo ${id}`,
  grupos_musculares: ["Costas"],
  exercicios: [{ nome: "Remada", series: "3", repeticoes: "10" }],
  criado_em: "2026-01-01T00:00:00.000Z",
});

const estado = (parcial: Partial<Estado> = {}): Estado => ({
  registros_treino: [],
  modelos_treino: [],
  ciclo_semanal_dias: ciclo,
  ...parcial,
});

const AGORA = new Date(2026, 11, 3, 10, 0, 0);

function lerOk(conteudo: string) {
  const r = lerBackup(conteudo);
  if (!r.ok) throw new Error(r.erro);
  return r.backup;
}

describe("montarBackup / lerBackup", () => {
  it("faz ida e volta sem perder dados", () => {
    const origem = estado({
      registros_treino: [registro("2026-12-01", "2026-12-01T10:00:00.000Z")],
      modelos_treino: [modelo("m1")],
    });
    const arquivo = montarBackup(origem, AGORA);
    expect(arquivo.formato).toBe("colafit-backup");
    expect(arquivo.versao).toBe(1);
    expect(lerOk(JSON.stringify(arquivo)).dados).toEqual(origem);
  });

  it("nomeia o arquivo com a data local", () => {
    expect(nomeArquivoBackup(AGORA)).toBe("colafit-backup-2026-12-03.json");
  });

  const invalido = (conteudo: string) => {
    const r = lerBackup(conteudo);
    if (r.ok) throw new Error("deveria ter sido rejeitado");
    return r.erro;
  };
  const base = () =>
    JSON.parse(
      JSON.stringify(
        montarBackup(estado({ registros_treino: [registro("2026-12-01", "x")] }), AGORA),
      ),
    );

  it("rejeita lixo, JSON de outro app e arquivos enormes", () => {
    expect(invalido("isto não é json")).toMatch(/JSON válido/);
    expect(invalido(JSON.stringify({ foo: 1 }))).toMatch(/não é um backup do ColaFit/);
    expect(invalido(JSON.stringify([1, 2]))).toMatch(/não é um backup do ColaFit/);
    expect(invalido("x".repeat(LIMITE_BYTES_BACKUP + 1))).toMatch(/grande demais/);
  });

  it("rejeita backup de versão futura com mensagem clara", () => {
    const b = base();
    b.versao = 99;
    expect(invalido(JSON.stringify(b))).toMatch(/versão mais nova/);
  });

  it("rejeita dados fora do contrato", () => {
    const comMudanca = (f: (b: ReturnType<typeof base>) => void) => {
      const b = base();
      f(b);
      return invalido(JSON.stringify(b));
    };
    expect(comMudanca((b) => (b.dados.registros_treino[0].data = "2026-02-31"))).toMatch(
      /corrompido/,
    );
    expect(comMudanca((b) => (b.dados.registros_treino[0].grupos_musculares = ["Orelha"]))).toMatch(
      /corrompido/,
    );
    expect(comMudanca((b) => delete b.dados.modelos_treino)).toMatch(/corrompido/);
    expect(
      comMudanca((b) => (b.dados.ciclo_semanal_dias = b.dados.ciclo_semanal_dias.slice(0, 6))),
    ).toMatch(/corrompido/);
    expect(comMudanca((b) => (b.dados.ciclo_semanal_dias[1].dia_semana = 0))).toMatch(/corrompido/);
  });
});

describe("mesclarBackup", () => {
  it("adiciona treinos de datas que só existem no backup", () => {
    const { estado: novo, resumo } = mesclarBackup(
      estado({ registros_treino: [registro("2026-12-01", "2026-12-01T10:00:00.000Z")] }),
      estado({ registros_treino: [registro("2026-12-02", "2026-12-02T10:00:00.000Z")] }),
    );
    expect(novo.registros_treino.map((r) => r.data).sort()).toEqual(["2026-12-01", "2026-12-02"]);
    expect(resumo).toMatchObject({ treinosNovos: 1, treinosAtualizados: 0, treinosMantidos: 0 });
  });

  it("na mesma data vence o registro atualizado por último", () => {
    const local = registro("2026-12-01", "2026-12-01T10:00:00.000Z", "Local");
    const antigo = registro("2026-12-01", "2026-12-01T09:00:00.000Z", "Backup antigo");
    const recente = registro("2026-12-01", "2026-12-01T11:00:00.000Z", "Backup recente");

    const a = mesclarBackup(
      estado({ registros_treino: [local] }),
      estado({ registros_treino: [antigo] }),
    );
    expect(a.estado.registros_treino[0]?.exercicios[0]?.nome).toBe("Local");
    expect(a.resumo.treinosMantidos).toBe(1);

    const b = mesclarBackup(
      estado({ registros_treino: [local] }),
      estado({ registros_treino: [recente] }),
    );
    expect(b.estado.registros_treino).toHaveLength(1);
    expect(b.estado.registros_treino[0]?.exercicios[0]?.nome).toBe("Backup recente");
    expect(b.resumo.treinosAtualizados).toBe(1);
  });

  it("empate favorece o dado local (importar duas vezes não muda nada)", () => {
    const r = registro("2026-12-01", "2026-12-01T10:00:00.000Z");
    const primeira = mesclarBackup(estado(), estado({ registros_treino: [r] }));
    const segunda = mesclarBackup(primeira.estado, estado({ registros_treino: [r] }));
    expect(segunda.estado).toEqual(primeira.estado);
    expect(segunda.resumo.treinosMantidos).toBe(1);
  });

  it("não deixa o backup criar duas entradas para a mesma data", () => {
    const { estado: novo } = mesclarBackup(
      estado(),
      estado({
        registros_treino: [
          registro("2026-12-01", "2026-12-01T09:00:00.000Z", "A"),
          registro("2026-12-01", "2026-12-01T12:00:00.000Z", "B"),
        ],
      }),
    );
    expect(novo.registros_treino).toHaveLength(1);
    expect(novo.registros_treino[0]?.exercicios[0]?.nome).toBe("B");
  });

  it("mescla modelos por id e troca o ciclo pelo do backup", () => {
    const cicloBackup = ciclo.map((d) => ({ ...d, tipo: "treino" as const }));
    const { estado: novo, resumo } = mesclarBackup(
      estado({ modelos_treino: [modelo("a")] }),
      estado({ modelos_treino: [modelo("a"), modelo("b")], ciclo_semanal_dias: cicloBackup }),
    );
    expect(novo.modelos_treino.map((m) => m.id).sort()).toEqual(["a", "b"]);
    expect(resumo.modelosNovos).toBe(1);
    expect(novo.ciclo_semanal_dias).toEqual(cicloBackup);
  });

  it("nunca apaga dados locais", () => {
    const local = estado({
      registros_treino: [registro("2026-11-01", "2026-11-01T10:00:00.000Z")],
      modelos_treino: [modelo("local")],
    });
    const { estado: novo } = mesclarBackup(local, estado());
    expect(novo.registros_treino).toEqual(local.registros_treino);
    expect(novo.modelos_treino).toEqual(local.modelos_treino);
  });
});

describe("resumoEmTexto", () => {
  const r = (parcial: Partial<Parameters<typeof resumoEmTexto>[0]>) => ({
    treinosNovos: 0,
    treinosAtualizados: 0,
    treinosMantidos: 0,
    modelosNovos: 0,
    ...parcial,
  });

  it("descreve só o que muda, com plural correto", () => {
    expect(resumoEmTexto(r({ treinosNovos: 1 }))).toBe("1 treino novo.");
    expect(resumoEmTexto(r({ treinosNovos: 2, treinosAtualizados: 1, modelosNovos: 1 }))).toBe(
      "2 treinos novos, 1 treino atualizado e 1 modelo novo.",
    );
  });

  it("avisa quando os treinos locais prevalecem", () => {
    expect(resumoEmTexto(r({ treinosNovos: 1, treinosMantidos: 2 }))).toContain(
      "2 treinos seus já eram iguais ou mais recentes e ficam como estão.",
    );
  });

  it("diz que nada muda quando não há diferença", () => {
    expect(resumoEmTexto(r({ treinosMantidos: 3 }))).toMatch(/^Nada muda/);
  });
});

describe("backup com cargas por série", () => {
  const comCargas = (): RegistroTreino => ({
    ...registro("2026-12-10", "2026-12-10T10:00:00.000Z"),
    exercicios: [
      {
        nome: "Supino",
        series: "3",
        repeticoes: "10",
        series_feitas: [
          { carga: 40, repeticoes: 10 },
          { carga: 42.5, repeticoes: null },
        ],
      },
    ],
  });

  it("exportar e importar preserva as cargas", () => {
    const arquivo = montarBackup(estado({ registros_treino: [comCargas()] }), AGORA);
    const lido = lerBackup(JSON.stringify(arquivo));
    expect(lido.ok).toBe(true);
    if (lido.ok) {
      expect(lido.backup.dados.registros_treino[0]?.exercicios[0]?.series_feitas).toEqual(
        comCargas().exercicios[0]?.series_feitas,
      );
    }
  });

  it("backups antigos, sem cargas, continuam válidos", () => {
    const arquivo = montarBackup(
      estado({ registros_treino: [registro("2026-12-10", "x")] }),
      AGORA,
    );
    expect(lerBackup(JSON.stringify(arquivo)).ok).toBe(true);
  });

  it.each([
    ["carga negativa", { carga: -1, repeticoes: 10 }],
    ["carga absurda", { carga: 5000, repeticoes: 10 }],
    ["repetições fracionadas", { carga: 40, repeticoes: 10.5 }],
    ["texto no lugar de número", { carga: "40", repeticoes: 10 }],
  ])("rejeita %s", (_, serie) => {
    const r = comCargas();
    (r.exercicios[0] as unknown as { series_feitas: unknown[] }).series_feitas = [serie];
    const arquivo = montarBackup(estado({ registros_treino: [r] }), AGORA);
    expect(lerBackup(JSON.stringify(arquivo)).ok).toBe(false);
  });

  it("rejeita séries demais num exercício", () => {
    const r = comCargas();
    r.exercicios[0]!.series_feitas = Array.from({ length: 31 }, () => ({
      carga: 10,
      repeticoes: 10,
    }));
    const arquivo = montarBackup(estado({ registros_treino: [r] }), AGORA);
    expect(lerBackup(JSON.stringify(arquivo)).ok).toBe(false);
  });
});
