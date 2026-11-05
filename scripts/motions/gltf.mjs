import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// GLTFLoader's buffer-only path also works in Node; no canvas or Blender needed.
globalThis.ProgressEvent ??= class ProgressEvent extends Event {
  constructor(type, init = {}) {
    super(type);
    Object.assign(this, init);
  }
};

export function unpackGlb(bytes) {
  const jsonSize = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonSize).toString());
  const binaryStart = 20 + jsonSize + 8;
  return { json, binary: bytes.subarray(binaryStart) };
}

export function packGlb(json, binary) {
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonSize = Math.ceil(jsonBytes.length / 4) * 4;
  const binSize = Math.ceil(binary.length / 4) * 4;
  const result = Buffer.alloc(28 + jsonSize + binSize);
  result.writeUInt32LE(0x46546c67, 0);
  result.writeUInt32LE(2, 4);
  result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(jsonSize, 12);
  result.writeUInt32LE(0x4e4f534a, 16);
  result.fill(0x20, 20, 20 + jsonSize);
  jsonBytes.copy(result, 20);
  result.writeUInt32LE(binSize, 20 + jsonSize);
  result.writeUInt32LE(0x004e4942, 24 + jsonSize);
  binary.copy(result, 28 + jsonSize);
  return result;
}

export async function loadGlb(path) {
  const bytes = await readFile(path);
  return new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
}
