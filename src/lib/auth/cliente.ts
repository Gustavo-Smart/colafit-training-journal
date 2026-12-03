import type { SupabaseClient } from "@supabase/supabase-js";

import { lerConfigSupabase } from "./config";

/** Chave onde o Supabase guarda a sessão no localStorage (também lida no modo offline). */
export const CHAVE_SESSAO = "colafit:auth";

let promessa: Promise<SupabaseClient | null> | null = null;

/**
 * Cliente do Supabase, criado só no navegador e só se houver configuração. A biblioteca
 * é carregada sob demanda para não pesar no app quando o login está desativado.
 */
export function obterClienteSupabase(): Promise<SupabaseClient | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  promessa ??= (async () => {
    const config = lerConfigSupabase(import.meta.env as Record<string, unknown>);
    if (!config) return null;
    const { createClient } = await import("@supabase/supabase-js");
    return createClient(config.url, config.chave, {
      auth: {
        storageKey: CHAVE_SESSAO,
        persistSession: true,
        autoRefreshToken: true,
        // Necessário para os links de confirmação e de redefinição de senha enviados por e-mail.
        detectSessionInUrl: true,
      },
    });
  })();
  return promessa;
}
