// Executa o service worker gerado contra um ambiente simulado (caches, fetch, self)
// para validar precache, atualização e o fallback offline sem precisar de navegador.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { montarServiceWorker } from "../../scripts/pwa/montar-sw";

const ORIGEM = "http://app.test";
const modelo = readFileSync(resolve(__dirname, "../../scripts/pwa/sw.template.js"), "utf8");
const ROTAS = ["/", "/planejar", "/historico", "/treino"];
const PRECACHE = ["/assets/app-abc.js", "/assets/estilo-abc.css", "/icons/icon-192.png"];

type Handler = (evento: Record<string, unknown>) => void;

function urlDe(entrada: string | { url: string }): string {
  return new URL(typeof entrada === "string" ? entrada : entrada.url, ORIGEM).href;
}

function criarCaches(abertos: Map<string, Map<string, Response>>, rede: (url: string) => Response) {
  const abrir = async (nome: string) => {
    if (!abertos.has(nome)) abertos.set(nome, new Map());
    const loja = abertos.get(nome)!;
    return {
      add: async (req: { url: string }) => {
        const resposta = rede(urlDe(req));
        if (!resposta.ok) throw new Error(`falha ${resposta.status}`);
        loja.set(urlDe(req), resposta);
      },
      put: async (req: { url: string }, resposta: Response) => void loja.set(urlDe(req), resposta),
      match: async (req: { url: string }) => loja.get(urlDe(req))?.clone(),
    };
  };
  return {
    open: abrir,
    keys: async () => [...abertos.keys()],
    delete: async (nome: string) => abertos.delete(nome),
  };
}

function iniciar(
  versao: string,
  opcoes: { offline?: boolean; abertos?: Map<string, Map<string, Response>> } = {},
) {
  const abertos = opcoes.abertos ?? new Map<string, Map<string, Response>>();
  const estado = { offline: opcoes.offline ?? false, pulou: false, reivindicou: false };
  const redeSimulada = (url: string): Response => {
    const caminho = new URL(url).pathname;
    if (caminho.endsWith(".js"))
      return new Response("js", { headers: { "content-type": "text/javascript" } });
    if (caminho.endsWith(".css"))
      return new Response("css", { headers: { "content-type": "text/css" } });
    if (caminho.endsWith(".png"))
      return new Response("png", { headers: { "content-type": "image/png" } });
    return new Response(`html:${caminho}:${versao}`, { headers: { "content-type": "text/html" } });
  };
  const chamadas: string[] = [];
  const fetchSimulado = async (entrada: string | { url: string }) => {
    chamadas.push(urlDe(entrada));
    if (estado.offline) throw new TypeError("offline");
    return redeSimulada(urlDe(entrada));
  };
  class RequisicaoSimulada {
    url: string;
    constructor(url: string) {
      this.url = urlDe(url);
    }
  }
  const handlers: Record<string, Handler> = {};
  const self = {
    location: { origin: ORIGEM },
    addEventListener: (tipo: string, fn: Handler) => void (handlers[tipo] = fn),
    skipWaiting: () => void (estado.pulou = true),
    clients: { claim: async () => void (estado.reivindicou = true) },
  };
  const caches = criarCaches(abertos, redeSimulada);
  const codigo = montarServiceWorker(modelo, versao, PRECACHE, ROTAS);
  new Function("self", "caches", "fetch", "Request", codigo)(
    self,
    caches,
    fetchSimulado,
    RequisicaoSimulada,
  );

  const disparar = async (tipo: string, extra: Record<string, unknown> = {}) => {
    const pendentes: Promise<unknown>[] = [];
    let resposta: Promise<Response> | undefined;
    handlers[tipo]?.({
      ...extra,
      waitUntil: (p: Promise<unknown>) => pendentes.push(p),
      respondWith: (p: Promise<Response>) => (resposta = p),
    });
    await Promise.all(pendentes);
    return resposta;
  };
  const buscar = (url: string, modo: "navigate" | "cors" = "cors") =>
    disparar("fetch", { request: { method: "GET", url: urlDe(url), mode: modo } });

  return { abertos, estado, chamadas, disparar, buscar };
}

describe("service worker", () => {
  it("pré-cacheia rotas e arquivos estáticos na instalação", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    const chaves = [...sw.abertos.get("colafit-v1")!.keys()];
    for (const url of [...ROTAS, ...PRECACHE]) expect(chaves).toContain(urlDe(url));
  });

  it("apaga caches de versões antigas e assume a página na ativação", async () => {
    const abertos = new Map<string, Map<string, Response>>([
      ["colafit-velho", new Map()],
      ["outro-app", new Map()],
    ]);
    const sw = iniciar("v2", { abertos });
    await sw.disparar("activate");
    expect([...abertos.keys()]).toEqual(["outro-app"]);
    expect(sw.estado.reivindicou).toBe(true);
  });

  it("só assume o controle quando recebe SKIP_WAITING", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    expect(sw.estado.pulou).toBe(false);
    await sw.disparar("message", { data: { type: "SKIP_WAITING" } });
    expect(sw.estado.pulou).toBe(true);
  });

  it("offline: navegação abre a rota em cache, ignorando a query", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    sw.estado.offline = true;
    const resposta = await (await sw.buscar("/treino?data=2026-12-03", "navigate"))!;
    expect(await resposta.text()).toBe("html:/treino:v1");
  });

  it("offline: rota desconhecida cai na página inicial", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    sw.estado.offline = true;
    const resposta = await (await sw.buscar("/nao-existe", "navigate"))!;
    expect(await resposta.text()).toBe("html:/:v1");
  });

  it("offline sem nada em cache: a falha de rede é propagada", async () => {
    const sw = iniciar("v1");
    sw.estado.offline = true;
    await expect(sw.buscar("/", "navigate").then((r) => r)).rejects.toThrow("offline");
  });

  it("online: navegação usa a rede e atualiza o HTML em cache", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    const resposta = await (await sw.buscar("/historico?x=1", "navigate"))!;
    expect(await resposta.text()).toBe("html:/historico:v1");
    expect(sw.chamadas.at(-1)).toBe(urlDe("/historico?x=1"));
  });

  it("assets estáticos saem do cache sem tocar a rede", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    const antes = sw.chamadas.length;
    sw.estado.offline = true;
    const resposta = await (await sw.buscar("/assets/app-abc.js"))!;
    expect(await resposta.text()).toBe("js");
    expect(sw.chamadas.length).toBe(antes);
  });

  it("ignora requisições que não são GET, de outra origem ou fora das regras", async () => {
    const sw = iniciar("v1");
    await sw.disparar("install");
    const ignora = async (requisicao: Record<string, unknown>) =>
      expect(await sw.disparar("fetch", { request: requisicao })).toBeUndefined();
    await ignora({ method: "POST", url: urlDe("/planejar"), mode: "navigate" });
    await ignora({ method: "GET", url: "http://outra.origem/assets/x.js", mode: "cors" });
    await ignora({ method: "GET", url: urlDe("/_serverFn/abc"), mode: "cors" });
  });
});
