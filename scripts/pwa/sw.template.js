// Service worker do ColaFit. É um TEMPLATE: o plugin `scripts/pwa/vite-plugin-sw.ts`
// troca os três marcadores `__...__` abaixo e emite o resultado como /sw.js no build.
//
// Estratégias:
//  - Precache no install: rotas (HTML), assets com hash, ícones e o modelo 3D.
//  - /assets, /icons, /motions: cache-first (os arquivos têm hash ou raramente mudam).
//  - Navegação: rede primeiro; sem rede, serve o HTML em cache da mesma rota
//    (ignorando a query) e, por último, o da página inicial.
//  - A atualização só assume quando o usuário aceita (mensagem SKIP_WAITING).

const VERSAO = "__VERSAO__";
const PRECACHE = __PRECACHE__;
const ROTAS = __ROTAS__;
const PREFIXO_CACHE = "colafit-";
const CACHE = PREFIXO_CACHE + VERSAO;
const ESTATICOS = /^\/(assets|icons|motions)\//;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        [...ROTAS, ...PRECACHE].map((url) =>
          // "reload" evita guardar uma resposta velha do cache HTTP do navegador.
          cache.add(new Request(url, { cache: "reload" })),
        ),
      ),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const nomes = await caches.keys();
      await Promise.all(
        nomes
          .filter((nome) => nome.startsWith(PREFIXO_CACHE) && nome !== CACHE)
          .map((nome) => caches.delete(nome)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(responderNavegacao(request, url));
    return;
  }
  if (ESTATICOS.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(cachePrimeiroDepoisRede(request));
  }
});

function chaveRota(url) {
  const caminho = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
  return new Request(url.origin + caminho);
}

async function responderNavegacao(request, url) {
  const cache = await caches.open(CACHE);
  try {
    const resposta = await fetch(request);
    const tipo = resposta.headers.get("content-type") || "";
    if (
      resposta.ok &&
      tipo.includes("text/html") &&
      ROTAS.includes(chaveRota(url).url.slice(url.origin.length))
    ) {
      cache.put(chaveRota(url), resposta.clone());
    }
    return resposta;
  } catch (erro) {
    const emCache =
      (await cache.match(chaveRota(url))) || (await cache.match(new Request(url.origin + "/")));
    if (emCache) return emCache;
    throw erro;
  }
}

async function cachePrimeiroDepoisRede(request) {
  const cache = await caches.open(CACHE);
  const emCache = await cache.match(request);
  if (emCache) return emCache;
  const resposta = await fetch(request);
  if (resposta.ok) cache.put(request, resposta.clone());
  return resposta;
}
