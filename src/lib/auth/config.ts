// Leitura e validação da configuração do Supabase. Sem URL e chave válidas o login fica
// desativado e o app funciona como antes (dados só no aparelho), em vez de quebrar.

export interface ConfigSupabase {
  url: string;
  chave: string;
}

/**
 * A chave "service_role" ignora todas as regras de acesso do banco. Se alguém a colocar por
 * engano numa variável VITE_*, ela iria para o código público do app; por isso é recusada.
 */
export function ehChaveServiceRole(chave: string): boolean {
  if (chave.startsWith("sb_secret_")) return true;
  const partes = chave.split(".");
  if (partes.length !== 3) return false;
  try {
    const base64 = (partes[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))) as {
      role?: unknown;
    };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

function urlValida(bruta: string): string | null {
  try {
    const url = new URL(bruta);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function lerConfigSupabase(env: Record<string, unknown>): ConfigSupabase | null {
  const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const url = urlValida(texto(env["VITE_SUPABASE_URL"]));
  const chave = texto(env["VITE_SUPABASE_PUBLISHABLE_KEY"]) || texto(env["VITE_SUPABASE_ANON_KEY"]);
  if (!url || !chave) return null;
  if (ehChaveServiceRole(chave)) {
    console.error("[colafit] Chave secreta do Supabase detectada no navegador; login desativado.");
    return null;
  }
  return { url, chave };
}

/** Vale tanto no servidor (SSR) quanto no navegador: as variáveis VITE_* são fixadas no build. */
export function autenticacaoConfigurada(): boolean {
  return lerConfigSupabase(import.meta.env as Record<string, unknown>) !== null;
}
