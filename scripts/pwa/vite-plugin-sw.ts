import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { Plugin } from "vite";

import { montarServiceWorker } from "./montar-sw";

/** Rotas que o app serve (HTML renderizado no servidor) e que ficam disponíveis offline. */
const ROTAS = [
  "/",
  "/planejar",
  "/historico",
  "/treino",
  "/conta",
  "/entrar",
  "/recuperar",
  "/redefinir",
];

/** Só estes arquivos de `public/` entram no precache (evita licenças, markdown etc.). */
const EXTENSOES_PUBLICAS = new Set([
  ".png",
  ".svg",
  ".ico",
  ".glb",
  ".json",
  ".webmanifest",
  ".woff2",
]);

function listarPublico(dir: string, base = dir): string[] {
  const achados: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      achados.push(...listarPublico(caminho, base));
      continue;
    }
    const ponto = nome.lastIndexOf(".");
    if (ponto > 0 && EXTENSOES_PUBLICAS.has(nome.slice(ponto).toLowerCase())) {
      // `provenance.json` é só documentação do modelo, não precisa ir ao celular.
      if (nome === "provenance.json") continue;
      achados.push("/" + relative(base, caminho).split(sep).join("/"));
    }
  }
  return achados;
}

/**
 * Emite `/sw.js` no build do cliente, injetando a lista de arquivos a pré-cachear
 * e uma versão derivada do conteúdo (muda sempre que qualquer arquivo muda).
 */
export function pwaServiceWorker(): Plugin {
  let publicDir = "";
  let raiz = "";
  return {
    name: "colafit:pwa-service-worker",
    apply: "build",
    applyToEnvironment: (ambiente) => ambiente.name === "client",
    configResolved(config) {
      publicDir = config.publicDir || "";
      raiz = config.root;
    },
    generateBundle(_opcoes, bundle) {
      const publicos = publicDir ? listarPublico(publicDir) : [];
      const hash = createHash("sha1");

      // Arquivos gerados pelo Vite já têm hash no nome, então o nome basta.
      const gerados = Object.keys(bundle)
        .filter((nome) => /\.(js|css|woff2)$/.test(nome))
        .map((nome) => "/" + nome)
        .sort();
      gerados.forEach((nome) => hash.update(nome));

      // Arquivos de public/ mantêm o nome ao mudar, então entra o conteúdo.
      for (const url of publicos.sort()) {
        hash.update(url);
        hash.update(readFileSync(join(publicDir, url)));
      }

      const modelo = readFileSync(join(raiz, "scripts", "pwa", "sw.template.js"), "utf8");
      const versao = hash.digest("hex").slice(0, 12);
      const fonte = montarServiceWorker(modelo, versao, [...gerados, ...publicos], ROTAS);

      this.emitFile({ type: "asset", fileName: "sw.js", source: fonte });
    },
  };
}
