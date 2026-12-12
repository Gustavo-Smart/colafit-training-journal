import {
  montarCatalogo,
  type ExercicioBaseWger,
  type ExercicioWger,
  type ImagemWger,
  type TraducaoWger,
} from "./catalogo";
import { configWger, type ConfigWger } from "./config";

/**
 * Cliente da API pública do wger (https://wger.de/api/v2/), somente leitura e sem chave.
 * O servidor libera CORS (`Access-Control-Allow-Origin: *`), então o navegador chama direto.
 * URL, idioma e validade do cache vêm de `config.ts` (variáveis VITE_WGER_*, todas opcionais).
 *
 * O wger não tem busca textual útil por nome, então baixamos o catálogo no idioma configurado
 * (padrão português) uma vez (3 requisições: traduções, exercícios-base e imagens) e guardamos
 * uma versão reduzida no `localStorage`. Assim a busca é instantânea e funciona offline depois da
 * primeira carga. As imagens são opcionais: se essa requisição falhar, o catálogo vem sem fotos.
 */

export const CHAVE_CACHE_WGER = "colafit:wger:v1";

interface PaginaWger<T> {
  results: T[];
  next: string | null;
}

export type OrigemCatalogo = "rede" | "cache" | "cache-vencido";

export type ResultadoCatalogo =
  { ok: true; catalogo: ExercicioWger[]; origem: OrigemCatalogo } | { ok: false; erro: string };

interface Dependencias {
  fetchImpl?: typeof fetch;
  armazenamento?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  agora?: () => number;
  /** Por padrão, a configuração do build (`configWger()`). */
  config?: ConfigWger;
}

interface CacheGravado {
  versao: 2;
  /** `urlBase|idioma` de quando foi gravado: trocar a configuração invalida o cache. */
  origem: string;
  gravado_em: number;
  catalogo: ExercicioWger[];
}

const origemDoCache = (c: ConfigWger) => `${c.urlBase}|${c.idioma}`;

function lerCache(
  armazenamento: Dependencias["armazenamento"],
  config: ConfigWger,
): CacheGravado | null {
  try {
    const bruto = armazenamento?.getItem(CHAVE_CACHE_WGER);
    if (!bruto) return null;
    const c = JSON.parse(bruto) as Partial<CacheGravado>;
    if (
      c.versao !== 2 ||
      c.origem !== origemDoCache(config) ||
      typeof c.gravado_em !== "number" ||
      !Array.isArray(c.catalogo)
    ) {
      return null;
    }
    return c as CacheGravado;
  } catch {
    return null;
  }
}

function gravarCache(
  armazenamento: Dependencias["armazenamento"],
  config: ConfigWger,
  catalogo: ExercicioWger[],
  agora: number,
) {
  try {
    const c: CacheGravado = {
      versao: 2,
      origem: origemDoCache(config),
      gravado_em: agora,
      catalogo,
    };
    armazenamento?.setItem(CHAVE_CACHE_WGER, JSON.stringify(c));
  } catch {
    // cota cheia ou modo privado: segue sem cache
  }
}

/**
 * Percorre `next` até o fim, com teto de páginas para nunca entrar em laço. Só segue `next` que
 * fique na mesma origem da API configurada: uma resposta não pode desviar o app para outro host.
 */
async function baixarTudo<T>(url: string, fetchImpl: typeof fetch, maxPaginas = 10): Promise<T[]> {
  const origem = new URL(url).origin;
  const itens: T[] = [];
  let proxima: string | null = url;
  for (let n = 0; proxima && n < maxPaginas; n++) {
    if (new URL(proxima).origin !== origem) throw new Error("paginação fora da origem do wger");
    const resp: Response = await fetchImpl(proxima, { headers: { Accept: "application/json" } });
    if (!resp.ok) throw new Error(`wger respondeu ${resp.status}`);
    const pagina = (await resp.json()) as PaginaWger<T>;
    if (!Array.isArray(pagina.results)) throw new Error("resposta inesperada do wger");
    itens.push(...pagina.results);
    proxima = pagina.next;
  }
  return itens;
}

/**
 * Devolve o catálogo em português. Ordem: cache válido → rede → cache vencido (se a rede falhar).
 * Nunca lança: erros viram `{ ok: false, erro }` com mensagem pronta para o usuário.
 */
export async function carregarCatalogoWger(deps: Dependencias = {}): Promise<ResultadoCatalogo> {
  const fetchImpl = deps.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : null);
  const armazenamento =
    deps.armazenamento !== undefined
      ? deps.armazenamento
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  const agora = (deps.agora ?? Date.now)();
  const config = deps.config ?? configWger();

  const cache = lerCache(armazenamento, config);
  if (cache && agora - cache.gravado_em < config.validadeCacheMs && cache.catalogo.length > 0) {
    return { ok: true, catalogo: cache.catalogo, origem: "cache" };
  }

  try {
    if (!fetchImpl) throw new Error("sem fetch");
    const [traducoes, bases, imagens] = await Promise.all([
      baixarTudo<TraducaoWger>(
        `${config.urlBase}/exercise-translation/?language=${config.idioma}&limit=500&format=json`,
        fetchImpl,
      ),
      baixarTudo<ExercicioBaseWger>(
        `${config.urlBase}/exercise/?limit=1000&format=json`,
        fetchImpl,
      ),
      baixarTudo<ImagemWger>(
        `${config.urlBase}/exerciseimage/?limit=500&format=json`,
        fetchImpl,
      ).catch(() => [] as ImagemWger[]),
    ]);
    const catalogo = montarCatalogo(traducoes, bases, imagens, {
      origemImagens: new URL(config.urlBase).origin,
    });
    if (catalogo.length === 0) throw new Error("catálogo vazio");
    gravarCache(armazenamento, config, catalogo, agora);
    return { ok: true, catalogo, origem: "rede" };
  } catch {
    if (cache && cache.catalogo.length > 0) {
      return { ok: true, catalogo: cache.catalogo, origem: "cache-vencido" };
    }
    return {
      ok: false,
      erro: "Não foi possível carregar o catálogo do wger. Verifique a conexão e tente de novo.",
    };
  }
}
