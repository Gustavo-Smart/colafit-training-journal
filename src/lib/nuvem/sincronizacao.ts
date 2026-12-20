/**
 * Motor de sincronização com a nuvem.
 *
 * O app é "local primeiro": toda gravação vai ao aparelho na hora (funciona sem internet) e, com
 * a conta logada, as mudanças sobem em seguida. Descer (baixar tudo e reconciliar) acontece ao
 * entrar, ao voltar a internet e quando o usuário pede; subir acontece depois de cada gravação.
 *
 * O repositório é injetado (`RepositorioNuvem`), então a lógica é testada sem rede.
 */
import { useSyncExternalStore } from "react";

import { aplicarEstadoDaNuvem, limparDadosLocais, obterDados, observarMudancas } from "../acoes";
import { juntarFila, lerFila, type Pendencia } from "./fila";
import { reconciliar } from "./reconciliar";
import type { RepositorioNuvem } from "./repositorio";

export const CHAVE_FILA = "colafit:nuvem:fila";
export const CHAVE_DONO = "colafit:nuvem:dono";
export const CHAVE_ULTIMA = "colafit:nuvem:ultima";

export type FaseNuvem = "inativa" | "sincronizando" | "ok" | "erro" | "offline";

export interface StatusNuvem {
  fase: FaseNuvem;
  /** ISO da última sincronização concluída, ou null. */
  ultima: string | null;
  /** Alterações do aparelho que ainda não chegaram à nuvem. */
  pendentes: number;
}

type Armazenamento = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const MENSAGEM_FALHA =
  "Não foi possível sincronizar agora. Suas alterações ficam salvas e sobem depois.";

// ---------------------------------------------------------------- status (store externa)

const STATUS_SERVIDOR: StatusNuvem = { fase: "inativa", ultima: null, pendentes: 0 };
let status: StatusNuvem = STATUS_SERVIDOR;
const ouvintes = new Set<() => void>();

function definirStatus(parcial: Partial<StatusNuvem>) {
  status = { ...status, ...parcial };
  ouvintes.forEach((f) => f());
}

export function useStatusNuvem(): StatusNuvem {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => status,
    () => STATUS_SERVIDOR,
  );
}

// ---------------------------------------------------------------- fila guardada no aparelho

function lerFilaGuardada(arm: Armazenamento): Pendencia[] {
  try {
    return lerFila(arm.getItem(CHAVE_FILA));
  } catch {
    return [];
  }
}

function guardarFila(arm: Armazenamento, fila: Pendencia[]) {
  try {
    if (fila.length) arm.setItem(CHAVE_FILA, JSON.stringify(fila));
    else arm.removeItem(CHAVE_FILA);
  } catch {
    // Sem espaço para a fila: o treino já foi gravado; a próxima sincronização completa recupera.
  }
}

// ---------------------------------------------------------------- envio

/** Mudanças locais ocorridas durante um envio; ver `sincronizarCom`. */
let capturadas: Pendencia[] | null = null;

/** Guarda na fila as mudanças locais (é o que o observador de gravações chama). */
export function registrarMudancas(mudancas: Pendencia[], arm: Armazenamento = window.localStorage) {
  capturadas?.push(...mudancas);
  const fila = juntarFila(lerFilaGuardada(arm), mudancas);
  guardarFila(arm, fila);
  definirStatus({ pendentes: fila.length });
}

/** Sobe as pendências, uma tabela por vez. Devolve o que sobrou (vazio = tudo enviado). */
export async function enviarPendencias(
  repo: RepositorioNuvem,
  userId: string,
  fila: Pendencia[],
): Promise<Pendencia[]> {
  const estado = obterDados();
  const registros = new Map(estado.registros_treino.map((r) => [r.data, r]));
  const modelos = new Map(estado.modelos_treino.map((m) => [m.id, m]));
  const ciclo = new Map(estado.ciclo_semanal_dias.map((d) => [String(d.dia_semana), d]));

  const chaves = (tipo: Pendencia["tipo"], op: Pendencia["op"]) =>
    fila.filter((p) => p.tipo === tipo && p.op === op).map((p) => p.chave);
  const existentes = <T>(mapa: Map<string, T>, ks: string[]) =>
    ks.map((k) => mapa.get(k)).filter((v): v is T => v !== undefined);

  let restante = fila;
  const concluir = (tipo: Pendencia["tipo"], op: Pendencia["op"]) => {
    restante = restante.filter((p) => !(p.tipo === tipo && p.op === op));
  };

  try {
    // Apagar antes de salvar: trocar a data de um treino é "apagar a antiga + salvar a nova".
    const datasApagadas = chaves("registro", "apagar");
    if (datasApagadas.length) await repo.apagarRegistros(userId, datasApagadas);
    concluir("registro", "apagar");

    const idsApagados = chaves("modelo", "apagar");
    if (idsApagados.length) await repo.apagarModelos(userId, idsApagados);
    concluir("modelo", "apagar");

    const regs = existentes(registros, chaves("registro", "salvar"));
    if (regs.length) await repo.salvarRegistros(userId, regs);
    concluir("registro", "salvar");

    const mods = existentes(modelos, chaves("modelo", "salvar"));
    if (mods.length) await repo.salvarModelos(userId, mods);
    concluir("modelo", "salvar");

    const dias = existentes(ciclo, chaves("ciclo", "salvar"));
    if (dias.length) await repo.salvarCiclo(userId, dias);
    concluir("ciclo", "salvar");
  } catch (erro) {
    console.error("[colafit] falha ao enviar para a nuvem", erro);
  }
  return restante;
}

// ---------------------------------------------------------------- sincronização

export interface OpcoesSincronizacao {
  /** Baixar tudo e reconciliar (ao entrar, ao voltar a internet, a pedido). Falso: só enviar. */
  baixar: boolean;
  armazenamento?: Armazenamento;
  agora?: () => Date;
}

export type ResultadoSincronizacao = { ok: true; pendentes: number } | { ok: false; erro: string };

export async function sincronizarCom(
  repo: RepositorioNuvem,
  userId: string,
  { baixar, armazenamento = window.localStorage, agora = () => new Date() }: OpcoesSincronizacao,
): Promise<ResultadoSincronizacao> {
  try {
    let fila = lerFilaGuardada(armazenamento);
    const dono = armazenamento.getItem(CHAVE_DONO);

    // Outra conta usou este aparelho: o que está aqui é dela e já foi para a nuvem dela.
    if (dono && dono !== userId) {
      limparDadosLocais();
      fila = [];
      guardarFila(armazenamento, fila);
    }
    const primeiraSincronizacao = dono !== userId;

    if (baixar || primeiraSincronizacao) {
      const remoto = await repo.baixar();
      // Sem await entre ler o aparelho, reconciliar e aplicar: nada gravado no meio se perde.
      const { estado, enviar } = reconciliar({
        local: obterDados(),
        remoto,
        fila: lerFilaGuardada(armazenamento),
        primeiraSincronizacao,
      });
      aplicarEstadoDaNuvem(estado);
      armazenamento.setItem(CHAVE_DONO, userId);
      fila = enviar;
      guardarFila(armazenamento, fila);
    } else {
      fila = lerFilaGuardada(armazenamento);
    }

    // Alterações feitas enquanto o envio roda (e que podem ter mudado uma linha já enviada)
    // são capturadas e voltam para a fila.
    capturadas = [];
    try {
      fila = await enviarPendencias(repo, userId, fila);
      fila = juntarFila(fila, capturadas);
    } finally {
      capturadas = null;
    }
    guardarFila(armazenamento, fila);

    const momento = agora().toISOString();
    if (!fila.length) armazenamento.setItem(CHAVE_ULTIMA, momento);
    definirStatus({
      fase: fila.length ? "erro" : "ok",
      ultima: fila.length ? status.ultima : momento,
      pendentes: fila.length,
    });
    return fila.length ? { ok: false, erro: MENSAGEM_FALHA } : { ok: true, pendentes: 0 };
  } catch (erro) {
    console.error("[colafit] falha na sincronização", erro);
    definirStatus({ fase: "erro", pendentes: lerFilaGuardada(armazenamento).length });
    return { ok: false, erro: MENSAGEM_FALHA };
  }
}

// ---------------------------------------------------------------- ligação com o app

let iniciada = false;
let executando: Promise<ResultadoSincronizacao> | null = null;
let repetirDepois: OpcoesSincronizacao | null = null;
let temporizador: ReturnType<typeof setTimeout> | undefined;
let ultimaDescida = 0;

const ESPERA_ENVIO_MS = 1500;
const INTERVALO_DESCIDA_MS = 60_000;

async function contextoDaNuvem() {
  const { obterClienteSupabase } = await import("../auth/cliente");
  const cliente = await obterClienteSupabase();
  if (!cliente) return null;
  const { data } = await cliente.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return null;
  const { criarRepositorio } = await import("./repositorio");
  return { cliente, userId, repo: criarRepositorio(cliente) };
}

/** Sincroniza agora. Chamadas simultâneas se juntam: a segunda roda quando a primeira terminar. */
export async function sincronizarAgora(baixar = true): Promise<ResultadoSincronizacao> {
  if (typeof window === "undefined") return { ok: false, erro: MENSAGEM_FALHA };
  if (executando) {
    repetirDepois = { baixar: baixar || (repetirDepois?.baixar ?? false) };
    return executando;
  }
  if (!navigator.onLine) {
    definirStatus({ fase: "offline", pendentes: lerFilaGuardada(window.localStorage).length });
    return { ok: false, erro: "Sem internet. Suas alterações sobem quando a conexão voltar." };
  }
  executando = (async () => {
    definirStatus({ fase: "sincronizando" });
    try {
      const ctx = await contextoDaNuvem();
      if (!ctx) {
        definirStatus({ fase: "inativa" });
        return { ok: false, erro: "Entre na sua conta para sincronizar." } as const;
      }
      if (baixar) ultimaDescida = Date.now();
      return await sincronizarCom(ctx.repo, ctx.userId, { baixar });
    } catch (erro) {
      console.error("[colafit] falha ao preparar a sincronização", erro);
      definirStatus({ fase: "erro" });
      return { ok: false, erro: MENSAGEM_FALHA } as const;
    }
  })();
  try {
    return await executando;
  } finally {
    executando = null;
    if (repetirDepois) {
      const proxima = repetirDepois;
      repetirDepois = null;
      void sincronizarAgora(proxima.baixar);
    }
  }
}

function agendarEnvio() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => void sincronizarAgora(false), ESPERA_ENVIO_MS);
}

/**
 * Liga a sincronização (uma vez). Só faz sentido com o login configurado; quem chama decide
 * quando há sessão. Registra o observador de gravações e os eventos de rede e de foco.
 */
export function iniciarNuvem(): void {
  if (iniciada || typeof window === "undefined") return;
  iniciada = true;

  const arm = window.localStorage;
  definirStatus({
    fase: "inativa",
    ultima: arm.getItem(CHAVE_ULTIMA),
    pendentes: lerFilaGuardada(arm).length,
  });

  observarMudancas((mudancas) => {
    registrarMudancas(mudancas, arm);
    agendarEnvio();
  });

  window.addEventListener("online", () => void sincronizarAgora(true));
  window.addEventListener("offline", () =>
    definirStatus({ fase: "offline", pendentes: lerFilaGuardada(arm).length }),
  );
  document.addEventListener("visibilitychange", () => {
    if (
      document.visibilityState === "visible" &&
      Date.now() - ultimaDescida > INTERVALO_DESCIDA_MS
    ) {
      void sincronizarAgora(true);
    }
  });
}

/** Antes de sair da conta: sobe o que falta e, estando tudo na nuvem, apaga a cópia local. */
export async function prepararSaida(): Promise<{ limpou: boolean }> {
  if (typeof window === "undefined") return { limpou: false };
  if (lerFilaGuardada(window.localStorage).length && navigator.onLine) {
    await sincronizarAgora(false);
  }
  if (lerFilaGuardada(window.localStorage).length) return { limpou: false };
  // Sem dono marcado, nenhuma sincronização completou: o que está aqui pode não existir na nuvem.
  if (!window.localStorage.getItem(CHAVE_DONO)) return { limpou: false };
  limparDadosLocais();
  window.localStorage.removeItem(CHAVE_DONO);
  window.localStorage.removeItem(CHAVE_ULTIMA);
  definirStatus({ fase: "inativa", ultima: null, pendentes: 0 });
  return { limpou: true };
}

/** Exclui a conta e os dados no banco e apaga tudo deste aparelho. */
export async function excluirContaEDados(): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    const { obterClienteSupabase } = await import("../auth/cliente");
    const cliente = await obterClienteSupabase();
    if (!cliente) return { ok: false, erro: "O login não está configurado." };
    const { excluirContaNoBanco } = await import("./repositorio");
    await excluirContaNoBanco(cliente);
    limparDadosLocais();
    for (const chave of [CHAVE_FILA, CHAVE_DONO, CHAVE_ULTIMA])
      window.localStorage.removeItem(chave);
    definirStatus({ fase: "inativa", ultima: null, pendentes: 0 });
    await cliente.auth.signOut({ scope: "local" });
    return { ok: true };
  } catch (erro) {
    console.error("[colafit] falha ao excluir a conta", erro);
    return {
      ok: false,
      erro: "Não foi possível excluir a conta agora. Tente de novo em instantes.",
    };
  }
}
