// Leitura e validação da configuração do catálogo wger. Todas as variáveis são OPCIONAIS e
// PÚBLICAS (VITE_* vai para o código do navegador): a API de leitura do wger não usa chave, então
// não existe nenhum secret a cadastrar. Valor ausente ou inválido cai no padrão e gera um aviso,
// em vez de quebrar o app.

export interface ConfigWger {
  /** `false` esconde a busca no catálogo wger. */
  ativo: boolean;
  /** Base da API, sem barra final. Troque para apontar para um wger próprio (self-hosted). */
  urlBase: string;
  /** Id do idioma no wger (`/language/`): 7 = português. */
  idioma: number;
  validadeCacheMs: number;
  /** Mensagens sobre variáveis ignoradas, para o desenvolvedor ver no console. */
  avisos: string[];
}

const DIA_MS = 24 * 60 * 60 * 1000;

export const CONFIG_WGER_PADRAO: Readonly<ConfigWger> = {
  ativo: true,
  urlBase: "https://wger.de/api/v2",
  idioma: 7,
  validadeCacheMs: 7 * DIA_MS,
  avisos: [],
};

const DESLIGADO = new Set(["false", "0", "off", "nao", "não", "no"]);

/** https em qualquer host, http só em localhost; sem usuário/senha embutidos na URL. */
function urlBaseValida(bruta: string): string | null {
  try {
    const url = new URL(bruta);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function inteiroEntre(bruto: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(bruto)) return null;
  const n = Number(bruto);
  return n >= min && n <= max ? n : null;
}

/**
 * Variáveis lidas:
 * - `VITE_WGER_ATIVO`: `false`/`0`/`off`/`nao` desliga a busca (padrão: ligada)
 * - `VITE_WGER_URL`: base da API (padrão `https://wger.de/api/v2`)
 * - `VITE_WGER_IDIOMA`: id do idioma, 1–999 (padrão `7`, português)
 * - `VITE_WGER_CACHE_DIAS`: validade do cache, 1–90 dias (padrão `7`)
 */
export function lerConfigWger(env: Record<string, unknown>): ConfigWger {
  const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const avisos: string[] = [];
  const config: ConfigWger = { ...CONFIG_WGER_PADRAO, avisos };

  const ativo = texto(env["VITE_WGER_ATIVO"]).toLowerCase();
  if (ativo && DESLIGADO.has(ativo)) config.ativo = false;

  const url = texto(env["VITE_WGER_URL"]);
  if (url) {
    const valida = urlBaseValida(url);
    if (valida) config.urlBase = valida;
    else avisos.push("VITE_WGER_URL ignorada: use https://… (ou http://localhost), sem usuário.");
  }

  const idioma = texto(env["VITE_WGER_IDIOMA"]);
  if (idioma) {
    const n = inteiroEntre(idioma, 1, 999);
    if (n !== null) config.idioma = n;
    else avisos.push("VITE_WGER_IDIOMA ignorada: informe o id numérico do idioma (ex.: 7).");
  }

  const dias = texto(env["VITE_WGER_CACHE_DIAS"]);
  if (dias) {
    const n = inteiroEntre(dias, 1, 90);
    if (n !== null) config.validadeCacheMs = n * DIA_MS;
    else avisos.push("VITE_WGER_CACHE_DIAS ignorada: informe de 1 a 90.");
  }

  return config;
}

let emCache: ConfigWger | null = null;

/** Configuração do build atual (`import.meta.env`), lida uma vez; avisos vão para o console. */
export function configWger(): ConfigWger {
  if (!emCache) {
    emCache = lerConfigWger(import.meta.env as Record<string, unknown>);
    for (const a of emCache.avisos) console.warn(`[colafit] ${a}`);
  }
  return emCache;
}
