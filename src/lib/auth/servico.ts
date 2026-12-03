// Operações de autenticação sobre o cliente do Supabase. O cliente é injetado (`AuthLike`)
// para que a lógica seja testável sem rede e o provedor possa ser trocado sem mexer na UI.
import type { SupabaseClient } from "@supabase/supabase-js";

import { mensagemDeErroAuth } from "./erros";

export type AuthLike = Pick<
  SupabaseClient["auth"],
  "signInWithPassword" | "signUp" | "signOut" | "resetPasswordForEmail" | "updateUser"
>;

export type ResultadoAuth = { ok: true; precisaConfirmar?: boolean } | { ok: false; erro: string };

export interface ServicoAuth {
  entrar(email: string, senha: string): Promise<ResultadoAuth>;
  cadastrar(email: string, senha: string): Promise<ResultadoAuth>;
  sair(): Promise<ResultadoAuth>;
  recuperarSenha(email: string): Promise<ResultadoAuth>;
  atualizarSenha(novaSenha: string): Promise<ResultadoAuth>;
}

/** `origem` é o endereço do app (ex.: https://colafit.app); os links dos e-mails voltam para ele. */
export function criarServicoAuth(auth: AuthLike, origem: string): ServicoAuth {
  const falha = (erro: Parameters<typeof mensagemDeErroAuth>[0]): ResultadoAuth => ({
    ok: false,
    erro: mensagemDeErroAuth(erro),
  });

  // Erros de rede podem chegar como exceção em vez de `{ error }`.
  const protegido = async (acao: () => Promise<ResultadoAuth>): Promise<ResultadoAuth> => {
    try {
      return await acao();
    } catch (erro) {
      return falha(erro as { name?: string; message?: string });
    }
  };

  return {
    entrar: (email, senha) =>
      protegido(async () => {
        const { error } = await auth.signInWithPassword({ email, password: senha });
        return error ? falha(error) : { ok: true };
      }),

    cadastrar: (email, senha) =>
      protegido(async () => {
        const { data, error } = await auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: `${origem}/entrar` },
        });
        if (error) return falha(error);
        // Com confirmação de e-mail ligada não há sessão até o usuário clicar no link.
        return { ok: true, precisaConfirmar: !data.session };
      }),

    // Sai só deste aparelho e não depende de rede (o token local é apagado de qualquer jeito).
    sair: () =>
      protegido(async () => {
        const { error } = await auth.signOut({ scope: "local" });
        return error ? falha(error) : { ok: true };
      }),

    recuperarSenha: (email) =>
      protegido(async () => {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: `${origem}/redefinir`,
        });
        return error ? falha(error) : { ok: true };
      }),

    atualizarSenha: (novaSenha) =>
      protegido(async () => {
        const { error } = await auth.updateUser({ password: novaSenha });
        return error ? falha(error) : { ok: true };
      }),
  };
}
