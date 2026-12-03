// Gera os PNGs do PWA a partir de scripts/pwa/icone.svg.
// Uso: bun scripts/pwa/gerar-icones.mjs   (saída versionada em public/icons/)
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const svg = await readFile(join(raiz, "scripts", "pwa", "icone.svg"));
const saida = join(raiz, "public", "icons");
await mkdir(saida, { recursive: true });

// O desenho já cabe na zona segura (80%) do ícone maskable, então o mesmo
// SVG serve para os dois usos.
const alvos = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
];

for (const [nome, tamanho] of alvos) {
  await sharp(svg, { density: 384 })
    .resize(tamanho, tamanho)
    .png({ compressionLevel: 9 })
    .toFile(join(saida, nome));
  console.log("gerado", nome);
}
