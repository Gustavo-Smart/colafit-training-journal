/** Offline pose review (SVG), not a browser screenshot. Run after prepare.mjs.
 * node scripts/motions/render.mjs [output directory]
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import ts from "typescript";

const output = path.resolve(process.argv[2] ?? ".motion-work.local/review");
await mkdir(output, { recursive: true });
const bytes = await readFile("public/motions/atleta.glb");
const clips = JSON.parse(await readFile("public/motions/clips.json", "utf8"));
globalThis.fetch = async (url) =>
  String(url).endsWith(".glb")
    ? {
        ok: true,
        arrayBuffer: async () =>
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      }
    : { ok: true, json: async () => clips };
const moduleDir = path.resolve(".motion-work.local/modules");
await mkdir(moduleDir, { recursive: true });
for (const [name, file] of Object.entries({
  piloto: "src/components/motion/piloto.ts",
  manequim: "src/components/motion/manequim.ts",
  motions: "src/lib/motions/motions.ts",
  pose: "src/lib/motions/pose.ts",
  tipos: "src/lib/motions/tipos.ts",
})) {
  const result = ts
    .transpileModule(await readFile(file, "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    .outputText.replace(/(["'])@\/lib\/motions\/tipos\1/g, '"./tipos.mjs"')
    .replace(/(["'])\.\/(pose|tipos)\1/g, '"./$2.mjs"');
  await writeFile(path.join(moduleDir, `${name}.mjs`), result);
}
{
  const { carregarPiloto } = await import(pathToFileURL(path.join(moduleDir, "piloto.mjs")));
  const { criarManequim } = await import(pathToFileURL(path.join(moduleDir, "manequim.mjs")));
  const { MOTION_POR_ID } = await import(pathToFileURL(path.join(moduleDir, "motions.mjs")));
  const { amostrarPose } = await import(pathToFileURL(path.join(moduleDir, "pose.mjs")));

  function snapshot(root) {
    const group = new THREE.Group();
    root.updateMatrixWorld(true);
    root.traverseVisible((node) => {
      if (!node.isMesh) return;
      const geometry = node.geometry.clone();
      const positions = new Float32Array(geometry.getAttribute("position").count * 3);
      for (let i = 0; i < positions.length / 3; i++)
        node
          .getVertexPosition(i, new THREE.Vector3())
          .applyMatrix4(node.matrixWorld)
          .toArray(positions, i * 3);
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      const source = Array.isArray(node.material) ? node.material[0] : node.material;
      const material = new THREE.MeshLambertMaterial({
        color: source.color,
        vertexColors: Boolean(geometry.getAttribute("color")),
        side: THREE.DoubleSide,
        opacity: source.opacity,
        transparent: source.transparent,
      });
      group.add(new THREE.Mesh(geometry, material));
    });
    return group;
  }
  function render(group, azimuth) {
    const camera = new THREE.OrthographicCamera(-1.2, 1.2, 1.35, -1.05, 0.1, 20);
    camera.position.set(-5 * Math.sin(azimuth), 1.55, 5 * Math.cos(azimuth));
    camera.lookAt(0, 0.85, 0);
    camera.updateMatrixWorld(true);
    const triangles = [];
    const light = new THREE.Vector3(-2, 4, 3).normalize();
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    const normal = new THREE.Vector3(),
      color = new THREE.Color();
    group.traverse((node) => {
      if (!node.isMesh) return;
      const geometry = node.geometry,
        material = node.material;
      const pos = geometry.getAttribute("position"),
        colors = geometry.getAttribute("color"),
        index = geometry.index;
      const points = Array.from({ length: pos.count }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(pos, i).project(camera),
      );
      const count = index ? index.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
        a.fromBufferAttribute(pos, ids[0]);
        b.fromBufferAttribute(pos, ids[1]);
        c.fromBufferAttribute(pos, ids[2]);
        normal.subVectors(b, a).cross(c.clone().sub(a)).normalize();
        if (normal.dot(camera.position.clone().sub(a)) < 0) continue;
        color.copy(material.color);
        if (colors)
          color.multiply(
            new THREE.Color(
              (colors.getX(ids[0]) + colors.getX(ids[1]) + colors.getX(ids[2])) / 3,
              (colors.getY(ids[0]) + colors.getY(ids[1]) + colors.getY(ids[2])) / 3,
              (colors.getZ(ids[0]) + colors.getZ(ids[1]) + colors.getZ(ids[2])) / 3,
            ),
          );
        color.multiplyScalar(0.8 + 0.65 * Math.max(0, normal.dot(light)));
        const coords = ids
          .map(
            (id) =>
              `${(195 + points[id].x * 195).toFixed(2)},${(195 - points[id].y * 195).toFixed(2)}`,
          )
          .join(" ");
        triangles.push({
          z: ids.reduce((n, id) => n + points[id].z, 0) / 3,
          svg: `<polygon points="${coords}" fill="#${color.getHexString()}" fill-opacity="${material.opacity}" stroke="#${color.getHexString()}" stroke-width="0.3" stroke-opacity="${material.opacity}"/>`,
        });
      }
    });
    triangles.sort((a, b) => b.z - a.z);
    group.traverse((n) => {
      if (n.isMesh) {
        n.geometry.dispose();
        n.material.dispose();
      }
    });
    return `<svg x="0" y="0" width="390" height="390" viewBox="0 0 390 390">${triangles.map((t) => t.svg).join("")}</svg>`;
  }
  for (const id of ["agachamento", "agachamento-barra", "supino-reto", "corrida"]) {
    const motion = MOTION_POR_ID.get(id);
    const cor = id === "supino-reto" ? "#3b82f6" : id === "corrida" ? "#ef4444" : "#f59e0b";
    const modern = await carregarPiloto(motion, cor);
    const original = criarManequim();
    original.preparar(motion, cor);
    const phases = id === "corrida" ? [0, 0.25, 0.5] : [0, 0.3, 0.5];
    let content = "";
    for (const [column, phase] of phases.entries()) {
      original.aplicar(amostrarPose(motion, phase * motion.duracao), motion);
      modern.amostrar(phase * modern.duracao);
      for (const [row, root] of [original.grupo, modern.grupo].entries()) {
        content += `<g transform="translate(${20 + column * 400} ${90 + row * 430})">${render(snapshot(root), Math.PI / 3)}<text x="195" y="410" text-anchor="middle" fill="#aab4c3" font-size="13">${row === 0 ? "ANTES" : "PILOTO"} · ciclo ${Math.round(phase * 100)}%</text></g>`;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="970" viewBox="0 0 1240 970"><rect width="1240" height="970" fill="#10151c"/><text x="24" y="32" fill="#f59e0b" font-size="13" font-family="Arial">COLAFIT · REVISÃO DE POSES</text><text x="24" y="64" fill="white" font-size="24" font-family="Arial">${motion.rotulo}</text>${content}<text x="24" y="951" fill="#7f8d9e" font-size="12" font-family="Arial">Renderização offline das geometrias reais. Iluminação simplificada; não é captura do navegador.</text></svg>`;
    await writeFile(path.join(output, `${id}.svg`), svg);
    modern.dispose();
    original.dispose();
    console.log(`Saved ${id}.svg`);
  }
}
