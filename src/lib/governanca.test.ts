import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { backupAtrasado, diasDesdeBackup } from "./backup";
import { DADOS_PESSOAIS, DIAS_ENTRE_BACKUPS } from "./governanca";
import { VERSAO_ATUAL, VERSOES } from "./versoes";

const pasta = path.resolve(__dirname, "../../supabase/migrations");
const sql = readdirSync(pasta)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(path.join(pasta, f), "utf8"))
  .join("\n");

const TABELAS = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]!);

describe("regras de acesso do banco (migração SQL)", () => {
  it("cria as quatro tabelas do sistema", () => {
    expect(TABELAS.sort()).toEqual([
      "ciclo_semanal_dias",
      "modelos_treino",
      "registro_alteracoes",
      "registros_treino",
    ]);
  });

  it.each(TABELAS)("%s: RLS ligado e visitante (anon) sem acesso", (t) => {
    expect(sql).toMatch(new RegExp(`alter table public\\.${t}\\s+enable row level security`));
    expect(sql).toMatch(new RegExp(`revoke all on[^;]*public\\.${t}[^;]*from anon`));
  });

  it.each(TABELAS)("%s: toda política compara a coluna dona com o usuário logado", (t) => {
    const politicas = [
      ...sql.matchAll(new RegExp(`create policy "[^"]+" on public\\.${t}([^;]*);`, "g")),
    ];
    expect(politicas.length).toBeGreaterThan(0);
    for (const [, corpo] of politicas) {
      expect(corpo).toContain("user_id = (select auth.uid())");
      expect(corpo).not.toMatch(/using\s*\(\s*true\s*\)/);
      expect(corpo).not.toMatch(/to\s+(anon|public)\b/);
    }
  });

  it("registro de alterações é só leitura para o usuário", () => {
    const politicas = [
      ...sql.matchAll(/create policy "[^"]+" on public\.registro_alteracoes\s+for (\w+)/g),
    ];
    expect(politicas.map((p) => p[1])).toEqual(["select"]);
    expect(sql).toContain("grant select on public.registro_alteracoes to authenticated");
  });

  it("as tabelas de dados têm gatilho de registro para inserir, alterar e apagar", () => {
    for (const t of ["registros_treino", "modelos_treino", "ciclo_semanal_dias"]) {
      expect(sql).toMatch(
        new RegExp(
          `after insert or update or delete on public\\.${t}[\\s\\S]*?registrar_alteracao`,
        ),
      );
    }
  });

  it("nenhuma função expõe o banco a visitantes", () => {
    expect(sql).toMatch(/revoke all on function public\.excluir_minha_conta\(\) from public, anon/);
    expect(sql).not.toMatch(/service_role/);
  });
});

describe("dados pessoais declarados", () => {
  it("toda tabela citada existe no banco", () => {
    for (const d of DADOS_PESSOAIS) {
      for (const [, tabela] of d.onde.matchAll(/\b([a-z]+_[a-z_]+)\b/g)) {
        expect(TABELAS).toContain(tabela);
      }
    }
  });

  it("o campo de texto livre está marcado como sensível", () => {
    const livre = DADOS_PESSOAIS.find((d) => d.dado.startsWith("Observações"));
    expect(livre?.sensivel).toBe(true);
  });
});

describe("lembrete semanal de backup", () => {
  const agora = new Date("2026-12-20T12:00:00Z");

  it("sem backup anterior, está atrasado", () => {
    expect(backupAtrasado(null, agora)).toBe(true);
    expect(diasDesdeBackup(null, agora)).toBeNull();
  });

  it(`só avisa a partir de ${DIAS_ENTRE_BACKUPS} dias`, () => {
    expect(backupAtrasado("2026-12-14T12:01:00Z", agora)).toBe(false);
    expect(backupAtrasado("2026-12-13T12:00:00Z", agora)).toBe(true);
    expect(diasDesdeBackup("2026-12-10T12:00:00Z", agora)).toBe(10);
  });

  it("data inválida conta como sem backup", () => {
    expect(backupAtrasado("ontem", agora)).toBe(true);
    expect(diasDesdeBackup("ontem", agora)).toBeNull();
  });
});

describe("versões do sistema", () => {
  it("a mais nova vem primeiro e é a atual", () => {
    const datas = VERSOES.map((v) => v.data);
    expect([...datas].sort().reverse()).toEqual(datas);
    expect(VERSAO_ATUAL).toBe(VERSOES[0]);
  });

  it("etiquetas e nomes não se repetem, e a atual tem nome", () => {
    expect(new Set(VERSOES.map((v) => v.versao)).size).toBe(VERSOES.length);
    expect(new Set(VERSOES.map((v) => v.nome)).size).toBe(VERSOES.length);
    expect(VERSAO_ATUAL.nome).toBe("faixa-marrom");
  });

  it("existe um ponto de retorno commitado", () => {
    expect(VERSOES.some((v) => v.pontoDeRetorno && v.commit)).toBe(true);
  });
});
