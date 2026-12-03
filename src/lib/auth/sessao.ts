/**
 * Estado da sessão do usuário (store externa, no mesmo estilo de `acoes.ts`).
 *
 * Estados: "desativado" (sem Supabase configurado: o app funciona como sempre),
 * "carregando" (lendo a sessão guardada), "autenticado" e "anonimo".
 */
import type { AuthChangeEvent, Session, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { CHAVE_SESSAO, obterClienteSupabase } from "./cliente";
import { autenticacaoConfigurada } from "./config";
import { criarServicoAuth, type ServicoAuth } from "./servico";

export type StatusSessao = "carregando" | "autenticado" | "anonimo" | "desativado";

export interface EstadoSessao {
  status: StatusSessao;
  email: string | null;
  /** Verdadeiro quando o usuário chegou pelo link "esqueci a senha" e precisa definir uma nova. */
  recuperandoSenha: boolean;
}

type AuthDaSessao = Pick<SupabaseClient["auth"], "getSession" | "onAuthStateChange">;

const estadoInicial = (): EstadoSessao => ({
  status: autenticacaoConfigurada() ? "carregando" : "desativado",
  email: null,
  recuperandoSenha: false,
});

/** Mesmo objeto sempre: o React exige snapshot estável no servidor. */
const ESTADO_SERVIDOR = estadoInicial();

let estado: EstadoSessao = estadoInicial();
let iniciada: Promise<void> | null = null;
const ouvintes = new Set<() => void>();

function definir(parcial: Partial<EstadoSessao>) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((f) => f());
}

function aplicarSessao(sessao: Session | null) {
  definir(
    sessao
      ? { status: "autenticado", email: sessao.user.email ?? null }
      : { status: "anonimo", email: null, recuperandoSenha: false },
  );
}

/**
 * Offline com o token vencido o Supabase não consegue renová-lo e devolve "sem sessão".
 * Como o app funciona sem internet, lemos o usuário guardado e deixamos o cliente renovar
 * o token quando a rede voltar; se a sessão tiver sido revogada, ele nos avisa depois.
 */
export function lerUsuarioGuardado(armazenamento: Pick<Storage, "getItem">): string | null | false {
  try {
    const bruto = armazenamento.getItem(CHAVE_SESSAO);
    if (!bruto) return false;
    const dados = JSON.parse(bruto) as { refresh_token?: unknown; user?: { email?: unknown } };
    if (typeof dados.refresh_token !== "string" || !dados.refresh_token || !dados.user)
      return false;
    return typeof dados.user.email === "string" ? dados.user.email : null;
  } catch {
    return false;
  }
}

/** Liga a store a um cliente de autenticação. Exportada para teste. */
export async function iniciarSessaoCom(
  auth: AuthDaSessao,
  armazenamento: Pick<Storage, "getItem">,
  estaOnline: () => boolean,
): Promise<void> {
  auth.onAuthStateChange((evento: AuthChangeEvent, sessao: Session | null) => {
    // Só atualiza o estado aqui; chamar a API do Supabase dentro deste callback pode travar.
    if (evento === "PASSWORD_RECOVERY") {
      definir({ status: "autenticado", email: sessao?.user.email ?? null, recuperandoSenha: true });
    } else if (evento === "SIGNED_OUT") {
      aplicarSessao(null);
    } else if (sessao) {
      definir({ status: "autenticado", email: sessao.user.email ?? null });
    } else if (evento === "INITIAL_SESSION") {
      // Tratado abaixo, com o plano B offline.
    } else {
      aplicarSessao(null);
    }
  });

  const { data, error } = await auth.getSession();
  if (data.session) {
    if (estado.status === "carregando") aplicarSessao(data.session);
    return;
  }
  if (estado.status !== "carregando") return;
  if (error || !estaOnline()) {
    const guardado = lerUsuarioGuardado(armazenamento);
    if (guardado !== false) {
      definir({ status: "autenticado", email: guardado });
      return;
    }
  }
  aplicarSessao(null);
}

/** Inicia (uma única vez) a leitura da sessão. Sem configuração, não faz nada. */
export function iniciarSessao(): Promise<void> {
  if (!autenticacaoConfigurada() || typeof window === "undefined") return Promise.resolve();
  iniciada ??= obterClienteSupabase()
    .then((cliente) => {
      if (!cliente) {
        definir({ status: "desativado" });
        return;
      }
      return iniciarSessaoCom(cliente.auth, window.localStorage, () => navigator.onLine);
    })
    .catch((erro) => {
      console.error("[colafit] falha ao iniciar a sessão", erro);
      definir({ status: "anonimo", email: null });
    });
  return iniciada;
}

/** Serviço de login/cadastro/saída ligado ao cliente real; `null` quando o login está desativado. */
export async function obterServicoAuth(): Promise<ServicoAuth | null> {
  const cliente = await obterClienteSupabase();
  return cliente ? criarServicoAuth(cliente.auth, window.location.origin) : null;
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

/** Leitura pontual do estado (fora de componentes React e em testes). */
export function lerEstadoSessao(): EstadoSessao {
  return estado;
}

export function useSessao(): EstadoSessao {
  return useSyncExternalStore(
    assinar,
    () => estado,
    () => ESTADO_SERVIDOR,
  );
}

/** Para testes: volta ao estado inicial e permite iniciar de novo. */
export function redefinirSessaoParaTestes(parcial: Partial<EstadoSessao> = {}) {
  iniciada = null;
  estado = { ...estadoInicial(), ...parcial };
  ouvintes.forEach((f) => f());
}
