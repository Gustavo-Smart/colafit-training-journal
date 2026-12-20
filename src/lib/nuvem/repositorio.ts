/**
 * Acesso ao banco (Supabase). É a única parte da sincronização que fala com a rede; o motor
 * (`sincronizacao.ts`) recebe um `RepositorioNuvem` e por isso é testado sem rede.
 *
 * Quem pode o quê é decidido no banco (RLS, ver supabase/migrations): mesmo que a tela errasse,
 * o banco só entrega e aceita linhas do dono. Aqui o `user_id` é enviado só por clareza.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Estado } from "../acoes";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "../dominio/constantes";
import {
  cicloParaLinha,
  linhaParaCiclo,
  linhaParaModelo,
  linhaParaRegistro,
  modeloParaLinha,
  registroParaLinha,
} from "./mapeamento";

export interface AlteracaoRegistrada {
  id: number;
  tabela: "registros_treino" | "modelos_treino" | "ciclo_semanal_dias";
  operacao: "INSERT" | "UPDATE" | "DELETE";
  resumo: string;
  feito_em: string;
}

export interface RepositorioNuvem {
  baixar(): Promise<Estado>;
  salvarRegistros(userId: string, itens: RegistroTreino[]): Promise<void>;
  apagarRegistros(userId: string, datas: string[]): Promise<void>;
  salvarModelos(userId: string, itens: ModeloTreino[]): Promise<void>;
  apagarModelos(userId: string, ids: string[]): Promise<void>;
  salvarCiclo(userId: string, itens: DiaCiclo[]): Promise<void>;
}

const PAGINA = 1000; // limite de linhas por resposta do Supabase
const LOTE = 100;

function emLotes<T>(itens: T[]): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += LOTE) lotes.push(itens.slice(i, i + LOTE));
  return lotes;
}

function conferir<T>(erro: { message: string } | null, dados: T): T {
  if (erro) throw new Error(erro.message);
  return dados;
}

export function criarRepositorio(cliente: SupabaseClient): RepositorioNuvem {
  async function baixarTabela<T>(tabela: string, ordem: string): Promise<T[]> {
    const todas: T[] = [];
    for (let de = 0; ; de += PAGINA) {
      const { data, error } = await cliente
        .from(tabela)
        .select("*")
        .order(ordem)
        .range(de, de + PAGINA - 1);
      const pagina = conferir(error, data ?? []) as T[];
      todas.push(...pagina);
      if (pagina.length < PAGINA) return todas;
    }
  }

  return {
    async baixar() {
      const [registros, modelos, ciclo] = await Promise.all([
        baixarTabela<Record<string, unknown>>("registros_treino", "data"),
        baixarTabela<Record<string, unknown>>("modelos_treino", "criado_em"),
        baixarTabela<Record<string, unknown>>("ciclo_semanal_dias", "dia_semana"),
      ]);
      const descartadas = { n: 0 };
      const manter = <T>(v: T | null): v is T => {
        if (v === null) descartadas.n++;
        return v !== null;
      };
      const estado: Estado = {
        registros_treino: registros.map((l) => linhaParaRegistro(l)).filter(manter),
        modelos_treino: modelos.map((l) => linhaParaModelo(l)).filter(manter),
        ciclo_semanal_dias: ciclo.map((l) => linhaParaCiclo(l)).filter(manter),
      };
      if (descartadas.n) {
        console.warn(
          `[colafit] ${descartadas.n} linha(s) da nuvem fora do formato foram ignoradas`,
        );
      }
      return estado;
    },

    async salvarRegistros(userId, itens) {
      for (const lote of emLotes(itens)) {
        const { error } = await cliente.from("registros_treino").upsert(
          lote.map((r) => registroParaLinha(r, userId)),
          { onConflict: "user_id,data" },
        );
        conferir(error, null);
      }
    },

    async apagarRegistros(userId, datas) {
      for (const lote of emLotes(datas)) {
        const { error } = await cliente
          .from("registros_treino")
          .delete()
          .eq("user_id", userId)
          .in("data", lote);
        conferir(error, null);
      }
    },

    async salvarModelos(userId, itens) {
      for (const lote of emLotes(itens)) {
        const { error } = await cliente.from("modelos_treino").upsert(
          lote.map((m) => modeloParaLinha(m, userId)),
          { onConflict: "user_id,id" },
        );
        conferir(error, null);
      }
    },

    async apagarModelos(userId, ids) {
      for (const lote of emLotes(ids)) {
        const { error } = await cliente
          .from("modelos_treino")
          .delete()
          .eq("user_id", userId)
          .in("id", lote);
        conferir(error, null);
      }
    },

    async salvarCiclo(userId, itens) {
      const { error } = await cliente.from("ciclo_semanal_dias").upsert(
        itens.map((d) => cicloParaLinha(d, userId)),
        { onConflict: "user_id,dia_semana" },
      );
      conferir(error, null);
    },
  };
}

/** Últimas alterações do próprio usuário (a política do banco só devolve as dele). */
export async function listarAlteracoes(
  cliente: SupabaseClient,
  limite = 100,
): Promise<AlteracaoRegistrada[]> {
  const { data, error } = await cliente
    .from("registro_alteracoes")
    .select("id, tabela, operacao, resumo, feito_em")
    .order("feito_em", { ascending: false })
    .limit(limite);
  return conferir(error, (data ?? []) as AlteracaoRegistrada[]);
}

/** Apaga a conta e todos os dados dela (função `excluir_minha_conta` do banco). */
export async function excluirContaNoBanco(cliente: SupabaseClient): Promise<void> {
  const { error } = await cliente.rpc("excluir_minha_conta");
  conferir(error, null);
}
