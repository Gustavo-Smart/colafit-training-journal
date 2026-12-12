import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHAVE_CACHE_WGER, carregarCatalogoWger } from "./cliente";
import { CONFIG_WGER_PADRAO, lerConfigWger } from "./config";

const VALIDADE_CACHE_MS = CONFIG_WGER_PADRAO.validadeCacheMs;

function armazenamentoFalso() {
  const dados = new Map<string, string>();
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    removeItem: (k: string) => void dados.delete(k),
    dados,
  };
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

/** fetch falso: roteia por trecho da URL e conta as chamadas. */
function fetchFalso(rotas: Record<string, () => Response>) {
  return vi.fn(async (entrada: RequestInfo | URL) => {
    const url = String(entrada);
    const chave = Object.keys(rotas).find((k) => url.includes(k));
    if (!chave) throw new Error(`rota inesperada: ${url}`);
    return rotas[chave]!();
  });
}

const rotasOk = () => ({
  "/exercise-translation/": () =>
    json({
      next: null,
      results: [
        { name: "Supino reto", exercise: 1, license_author: "bia" },
        { name: "Rosca direta", exercise: 2, license_author: "ana" },
      ],
    }),
  "/exercise/?": () =>
    json({
      next: null,
      results: [
        { id: 1, category: 11, muscles: [4], muscles_secondary: [5], equipment: [1] },
        { id: 2, category: 8, muscles: [1] },
      ],
    }),
  "/exerciseimage/": () =>
    json({
      next: null,
      results: [
        {
          exercise: 1,
          is_main: true,
          image: "https://wger.de/media/supino.png",
          thumbnails: { small: "https://wger.de/media/supino.png.200x200.png" },
        },
      ],
    }),
});

describe("carregarCatalogoWger", () => {
  let armazenamento: ReturnType<typeof armazenamentoFalso>;
  beforeEach(() => {
    armazenamento = armazenamentoFalso();
  });

  it("baixa da rede, monta o catálogo e grava no cache", async () => {
    const fetchImpl = fetchFalso(rotasOk());
    const r = await carregarCatalogoWger({ fetchImpl, armazenamento, agora: () => 1_000 });

    expect(r).toMatchObject({ ok: true, origem: "rede" });
    if (r.ok) {
      expect(r.catalogo.map((e) => [e.nome, e.grupo])).toEqual([
        ["Rosca direta", "Bíceps"],
        ["Supino reto", "Peito"],
      ]);
    }
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(armazenamento.dados.has(CHAVE_CACHE_WGER)).toBe(true);
  });

  it("traz músculos, equipamento e miniatura para o catálogo", async () => {
    const r = await carregarCatalogoWger({
      fetchImpl: fetchFalso(rotasOk()),
      armazenamento,
    });
    expect(r.ok && r.catalogo.find((e) => e.nome === "Supino reto")).toMatchObject({
      musculos: ["Peitoral"],
      secundarios: ["Tríceps"],
      equipamentos: ["Barra"],
      miniatura: "https://wger.de/media/supino.png.200x200.png",
    });
  });

  it("se as imagens falharem, o catálogo vem sem fotos mas continua funcionando", async () => {
    const fetchImpl = fetchFalso({ ...rotasOk(), "/exerciseimage/": () => json({}, 500) });
    const r = await carregarCatalogoWger({ fetchImpl, armazenamento });
    expect(r).toMatchObject({ ok: true, origem: "rede" });
    expect(r.ok && r.catalogo.every((e) => e.miniatura === undefined)).toBe(true);
  });

  it("não aceita miniatura de outro host", async () => {
    const fetchImpl = fetchFalso({
      ...rotasOk(),
      "/exerciseimage/": () =>
        json({
          next: null,
          results: [{ exercise: 1, thumbnails: { small: "https://intruso.example.com/a.png" } }],
        }),
    });
    const r = await carregarCatalogoWger({ fetchImpl, armazenamento });
    expect(r.ok && r.catalogo.every((e) => e.miniatura === undefined)).toBe(true);
  });

  it("ignora o cache de versão antiga (sem músculos nem fotos) e baixa de novo", async () => {
    armazenamento.setItem(
      CHAVE_CACHE_WGER,
      JSON.stringify({
        versao: 1,
        origem: `${CONFIG_WGER_PADRAO.urlBase}|${CONFIG_WGER_PADRAO.idioma}`,
        gravado_em: 1_000,
        catalogo: [{ id: 1, nome: "Velho", grupo: "Peito", autor: "x" }],
      }),
    );
    const r = await carregarCatalogoWger({
      fetchImpl: fetchFalso(rotasOk()),
      armazenamento,
      agora: () => 2_000,
    });
    expect(r).toMatchObject({ ok: true, origem: "rede" });
  });

  it("pede o idioma português (id 7) e a API sem chave", async () => {
    const fetchImpl = fetchFalso(rotasOk());
    await carregarCatalogoWger({ fetchImpl, armazenamento });
    const urls = fetchImpl.mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("exercise-translation/?language=7"))).toBe(true);
    for (const [, init] of fetchImpl.mock.calls as unknown as [unknown, RequestInit][]) {
      expect(JSON.stringify(init?.headers ?? {})).not.toMatch(/authorization/i);
    }
  });

  it("segue a paginação (`next`) até acabar", async () => {
    let pagina = 0;
    const fetchImpl = vi.fn(async (entrada: RequestInfo | URL) => {
      const url = String(entrada);
      if (url.includes("/exercise-translation/")) {
        pagina++;
        return pagina === 1
          ? json({
              next: "https://wger.de/api/v2/exercise-translation/?offset=1",
              results: [{ name: "Supino reto", exercise: 1 }],
            })
          : json({ next: null, results: [{ name: "Rosca direta", exercise: 2 }] });
      }
      return json({
        next: null,
        results: [
          { id: 1, category: 11, muscles: [] },
          { id: 2, category: 8, muscles: [] },
        ],
      });
    });
    const r = await carregarCatalogoWger({ fetchImpl, armazenamento });
    expect(r.ok && r.catalogo).toHaveLength(2);
    expect(pagina).toBe(2);
  });

  it("usa o cache válido sem chamar a rede", async () => {
    const fetchImpl = fetchFalso(rotasOk());
    await carregarCatalogoWger({ fetchImpl, armazenamento, agora: () => 1_000 });
    fetchImpl.mockClear();

    const r = await carregarCatalogoWger({
      fetchImpl,
      armazenamento,
      agora: () => 1_000 + VALIDADE_CACHE_MS - 1,
    });
    expect(r).toMatchObject({ ok: true, origem: "cache" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("recarrega da rede quando o cache venceu", async () => {
    const fetchImpl = fetchFalso(rotasOk());
    await carregarCatalogoWger({ fetchImpl, armazenamento, agora: () => 1_000 });
    fetchImpl.mockClear();

    const r = await carregarCatalogoWger({
      fetchImpl,
      armazenamento,
      agora: () => 1_000 + VALIDADE_CACHE_MS,
    });
    expect(r).toMatchObject({ ok: true, origem: "rede" });
    expect(fetchImpl).toHaveBeenCalled();
  });

  it("se a rede falhar com cache vencido, devolve o cache vencido", async () => {
    await carregarCatalogoWger({ fetchImpl: fetchFalso(rotasOk()), armazenamento, agora: () => 1 });
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const r = await carregarCatalogoWger({
      fetchImpl: offline,
      armazenamento,
      agora: () => 1 + VALIDADE_CACHE_MS * 2,
    });
    expect(r).toMatchObject({ ok: true, origem: "cache-vencido" });
  });

  it("sem rede e sem cache devolve erro amigável (sem lançar)", async () => {
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const r = await carregarCatalogoWger({ fetchImpl: offline, armazenamento });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/catálogo do wger/i);
  });

  it("trata HTTP de erro e corpo inesperado como falha", async () => {
    const http500 = fetchFalso({
      "/exercise-translation/": () => json({}, 500),
      "/exercise/?": () => json({ next: null, results: [] }),
    });
    expect((await carregarCatalogoWger({ fetchImpl: http500, armazenamento })).ok).toBe(false);

    const semResults = fetchFalso({
      "/exercise-translation/": () => json({ detail: "x" }),
      "/exercise/?": () => json({ next: null, results: [] }),
    });
    expect((await carregarCatalogoWger({ fetchImpl: semResults, armazenamento })).ok).toBe(false);
  });

  it("ignora cache corrompido e baixa de novo", async () => {
    armazenamento.setItem(CHAVE_CACHE_WGER, "{isso não é json");
    const r = await carregarCatalogoWger({ fetchImpl: fetchFalso(rotasOk()), armazenamento });
    expect(r).toMatchObject({ ok: true, origem: "rede" });
  });

  it("funciona sem armazenamento disponível", async () => {
    const r = await carregarCatalogoWger({
      fetchImpl: fetchFalso(rotasOk()),
      armazenamento: null,
    });
    expect(r).toMatchObject({ ok: true, origem: "rede" });
  });

  describe("parametrização (config)", () => {
    it("usa URL e idioma da configuração nas requisições", async () => {
      const fetchImpl = fetchFalso(rotasOk());
      const config = lerConfigWger({
        VITE_WGER_URL: "https://meu.wger.com/api/v2/",
        VITE_WGER_IDIOMA: "4",
      });
      await carregarCatalogoWger({ fetchImpl, armazenamento, config });
      const urls = fetchImpl.mock.calls.map((c) => String(c[0]));
      expect(urls).toContain(
        "https://meu.wger.com/api/v2/exercise-translation/?language=4&limit=500&format=json",
      );
      expect(urls).toContain("https://meu.wger.com/api/v2/exercise/?limit=1000&format=json");
    });

    it("respeita a validade do cache configurada", async () => {
      const config = lerConfigWger({ VITE_WGER_CACHE_DIAS: "1" });
      const fetchImpl = fetchFalso(rotasOk());
      await carregarCatalogoWger({ fetchImpl, armazenamento, config, agora: () => 0 });
      fetchImpl.mockClear();

      const dia = 24 * 60 * 60 * 1000;
      const dentro = await carregarCatalogoWger({
        fetchImpl,
        armazenamento,
        config,
        agora: () => dia - 1,
      });
      expect(dentro).toMatchObject({ ok: true, origem: "cache" });
      expect(fetchImpl).not.toHaveBeenCalled();

      const fora = await carregarCatalogoWger({
        fetchImpl,
        armazenamento,
        config,
        agora: () => dia,
      });
      expect(fora).toMatchObject({ ok: true, origem: "rede" });
    });

    it("trocar URL ou idioma invalida o cache (não mistura catálogos)", async () => {
      const fetchImpl = fetchFalso(rotasOk());
      await carregarCatalogoWger({ fetchImpl, armazenamento, agora: () => 1 });
      fetchImpl.mockClear();

      const outroIdioma = lerConfigWger({ VITE_WGER_IDIOMA: "2" });
      const r = await carregarCatalogoWger({
        fetchImpl,
        armazenamento,
        config: outroIdioma,
        agora: () => 2,
      });
      expect(r).toMatchObject({ ok: true, origem: "rede" });
      expect(fetchImpl).toHaveBeenCalled();
    });

    it("cache de outra configuração não serve nem de reserva offline", async () => {
      await carregarCatalogoWger({
        fetchImpl: fetchFalso(rotasOk()),
        armazenamento,
        agora: () => 1,
      });
      const offline = vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      });
      const r = await carregarCatalogoWger({
        fetchImpl: offline,
        armazenamento,
        config: lerConfigWger({ VITE_WGER_IDIOMA: "2" }),
        agora: () => 1 + VALIDADE_CACHE_MS * 2,
      });
      expect(r.ok).toBe(false);
    });

    it("não segue paginação para outro host", async () => {
      const fetchImpl = vi.fn(async (entrada: RequestInfo | URL) => {
        const url = String(entrada);
        if (url.includes("/exercise-translation/")) {
          return json({
            next: "https://intruso.example.com/api/v2/exercise-translation/?offset=1",
            results: [{ name: "Supino reto", exercise: 1 }],
          });
        }
        return json({ next: null, results: [{ id: 1, category: 11, muscles: [] }] });
      });
      const r = await carregarCatalogoWger({ fetchImpl, armazenamento });
      expect(r.ok).toBe(false);
      const hosts = fetchImpl.mock.calls.map((c) => new URL(String(c[0])).host);
      expect(hosts).not.toContain("intruso.example.com");
    });
  });
});
