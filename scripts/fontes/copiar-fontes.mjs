// Copia os woff2 (subset latin) dos pacotes @fontsource para src/assets/fonts/,
// de onde o src/styles.css os serve. Assim o app não depende do Google Fonts e
// funciona offline. Rode de novo ao atualizar os pacotes: bun scripts/fontes/copiar-fontes.mjs
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const destino = join(raiz, "src", "assets", "fonts");
await mkdir(destino, { recursive: true });

const arquivos = [
  ["@fontsource-variable/big-shoulders-display", "big-shoulders-display-latin-wght-normal.woff2"],
  ["@fontsource-variable/dm-sans", "dm-sans-latin-wght-normal.woff2"],
  ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2"],
  ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2"],
];

for (const [pacote, nome] of arquivos) {
  await copyFile(join(raiz, "node_modules", pacote, "files", nome), join(destino, nome));
  console.log("copiado", nome);
}
