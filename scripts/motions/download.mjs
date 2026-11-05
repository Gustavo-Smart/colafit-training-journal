/** Downloads the two official FREE Standard packages; never executed by the app. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { unzipSync } from "three/addons/libs/fflate.module.js";

const work = path.resolve(".motion-work.local");
const source = path.join(work, "source");
await mkdir(source, { recursive: true });
const packages = [
  {
    slug: "universal-base-characters",
    upload: "15861669",
    file: "base.zip",
    names: ["Superhero_Male_FullBody.gltf", "Superhero_Male_FullBody.bin", "License_Standard.txt"],
  },
  {
    slug: "universal-animation-library",
    upload: "17958403",
    file: "animation.zip",
    names: ["UAL1_Standard.glb", "License.txt", "README.txt"],
  },
];
const provenance = [];
for (const pkg of packages) {
  const archive = path.join(work, pkg.file);
  let bytes;
  try {
    bytes = await readFile(archive);
  } catch {
    const response = await fetch(`https://quaternius.itch.io/${pkg.slug}/file/${pkg.upload}`, {
      method: "POST",
    });
    if (!response.ok) throw new Error(`Official download unavailable: ${response.status}`);
    const { url } = await response.json();
    if (!url) throw new Error("No download URL returned by itch.io");
    const download = await fetch(url);
    if (!download.ok) throw new Error(`Download failed: ${download.status}`);
    bytes = Buffer.from(await download.arrayBuffer());
    await writeFile(archive, bytes);
  }
  const files = unzipSync(bytes, {
    filter: (file) => pkg.names.includes(path.posix.basename(file.name)),
  });
  for (const [filename, data] of Object.entries(files))
    await writeFile(path.join(source, path.posix.basename(filename)), data);
  provenance.push({
    source: `https://quaternius.itch.io/${pkg.slug}`,
    uploadId: pkg.upload,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
  });
  console.log(`Extracted ${pkg.slug}: ${Object.keys(files).length} source files`);
}
const response = await fetch("https://quaternius.com/license.html");
if (!response.ok) throw new Error("Current author license unavailable");
const html = await response.text();
const text = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
  .replace(/<[^>]+>/g, "\n")
  .replace(/\n\s*\n/g, "\n")
  .trim();
await writeFile(path.join(source, "LICENSE-current.txt"), text);
await writeFile(
  path.join(source, "provenance.json"),
  JSON.stringify({ retrievedAt: new Date().toISOString(), packages: provenance }, null, 2),
);
