import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Motion, ZonaMuscular } from "@/lib/motions/tipos";

export const PILOTOS: Readonly<
  Record<string, { clipe: string; equipamento: "nenhum" | "barra" | "supino" }>
> = {
  agachamento: { clipe: "agachamento", equipamento: "nenhum" },
  "agachamento-barra": { clipe: "agachamento-barra", equipamento: "barra" },
  "supino-reto": { clipe: "supino-reto", equipamento: "supino" },
  corrida: { clipe: "corrida", equipamento: "nenhum" },
};

export interface AtorMotion {
  grupo: THREE.Group;
  duracao: number;
  amostrar(tempo: number): void;
  dispose(): void;
}

// Cache only immutable bytes: each viewer owns its skeleton, mixer and GPU resources.
let modelo: Promise<ArrayBuffer> | undefined;
let clipes: Promise<unknown> | undefined;

/** Bytes do personagem; compartilhado entre os pilotos (clipes prontos) e o retarget em tempo real. */
export function obterModelo() {
  modelo ??= fetch("/motions/atleta.glb", { signal: AbortSignal.timeout(12_000) })
    .then((r) => {
      if (!r.ok) throw new Error("Personagem indisponível");
      return r.arrayBuffer();
    })
    .catch((erro) => {
      modelo = undefined;
      throw erro;
    });
  return modelo;
}

function obterClipes() {
  clipes ??= fetch("/motions/clips.json", { signal: AbortSignal.timeout(12_000) })
    .then((r) => {
      if (!r.ok) throw new Error("Animações indisponíveis");
      return r.json() as Promise<unknown>;
    })
    .catch((erro) => {
      clipes = undefined;
      throw erro;
    });
  return clipes;
}

export function liberarGrupo(grupo: THREE.Object3D) {
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiais = new Set<THREE.Material>();
  const esqueletos = new Set<THREE.Skeleton>();
  grupo.traverse((no) => {
    if (no instanceof THREE.Mesh) {
      geometrias.add(no.geometry);
      for (const material of Array.isArray(no.material) ? no.material : [no.material])
        materiais.add(material);
    }
    if (no instanceof THREE.SkinnedMesh) esqueletos.add(no.skeleton);
  });
  for (const geometria of geometrias) geometria.dispose();
  for (const material of materiais) material.dispose();
  for (const esqueleto of esqueletos) esqueleto.dispose();
}

/** Reject broken exports before the mixer can silently leave unbound limbs in T-pose. */
export function validarClipe(clipe: THREE.AnimationClip, grupo: THREE.Object3D) {
  if (!Number.isFinite(clipe.duration) || clipe.duration <= 0 || !clipe.tracks.length)
    throw new Error("Clipe inválido");
  const nomes = new Set(clipe.tracks.map((trilha) => trilha.name));
  const ossos = [
    "pelvis",
    "spine_01",
    "spine_02",
    "spine_03",
    "Head",
    "upperarm_l",
    "lowerarm_l",
    "hand_l",
    "upperarm_r",
    "lowerarm_r",
    "hand_r",
    "thigh_l",
    "calf_l",
    "foot_l",
    "thigh_r",
    "calf_r",
    "foot_r",
  ];
  if (!nomes.has("pelvis.position") || ossos.some((nome) => !nomes.has(`${nome}.quaternion`)))
    throw new Error("Clipe incompleto");
  for (const trilha of clipe.tracks) {
    const alvo = trilha.name.split(".")[0];
    const quantidade = trilha.getValueSize();
    if (
      !alvo ||
      !grupo.getObjectByName(alvo) ||
      ![...trilha.times, ...trilha.values].every(Number.isFinite) ||
      !trilha.validate()
    ) {
      throw new Error(`Trilha inválida: ${trilha.name}`);
    }
    if (trilha.name.endsWith(".quaternion")) {
      for (let i = 0; i < trilha.values.length; i += quantidade) {
        const norma = Math.hypot(...trilha.values.slice(i, i + 4));
        if (Math.abs(norma - 1) > 0.001) throw new Error(`Rotação inválida: ${trilha.name}`);
      }
    }
  }
}

// Ellipsoidal masks in the mesh's bind pose. Vertex colors deform with the skin;
// no extra shells, spheres or per-frame shader recompilation are needed.
type Regiao = readonly [ZonaMuscular, number, number, number, number, number, number];
const REGIOES: readonly Regiao[] = [
  ["peitoral", 0.1, 1.39, 0.08, 0.11, 0.12, 0.08],
  ["ombros", 0.24, 1.46, -0.02, 0.12, 0.11, 0.13],
  ["biceps", 0.36, 1.46, 0.0, 0.15, 0.07, 0.08],
  ["triceps", 0.37, 1.46, -0.11, 0.15, 0.07, 0.07],
  ["antebracos", 0.58, 1.455, -0.06, 0.16, 0.065, 0.075],
  ["abdomen", 0.04, 1.15, 0.07, 0.12, 0.18, 0.08],
  ["dorsal", 0.1, 1.28, -0.1, 0.14, 0.2, 0.08],
  ["trapezio", 0.07, 1.48, -0.1, 0.12, 0.12, 0.07],
  ["lombar", 0.06, 1.1, -0.11, 0.12, 0.14, 0.07],
  ["gluteos", 0.11, 0.91, -0.12, 0.12, 0.13, 0.08],
  ["quadriceps", 0.12, 0.73, 0.035, 0.1, 0.23, 0.09],
  ["posteriores", 0.12, 0.73, -0.12, 0.1, 0.22, 0.075],
  ["panturrilhas", 0.115, 0.32, -0.1, 0.08, 0.17, 0.08],
];

export function aplicarDestaques(grupo: THREE.Object3D, motion: Motion, cor: string) {
  const base = new THREE.Color("#78828e");
  const destaque = new THREE.Color(cor);
  const secundario = base.clone().lerp(destaque, 0.35);
  const color = new THREE.Color();
  grupo.traverse((no) => {
    if (!(no instanceof THREE.SkinnedMesh)) return;
    const pos = no.geometry.getAttribute("position");
    const rgb = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i)),
        y = pos.getY(i),
        z = pos.getZ(i);
      let primaria = 0,
        secundaria = 0;
      for (const [zona, cx, cy, cz, rx, ry, rz] of REGIOES) {
        const distancia = Math.sqrt(
          ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2,
        );
        const peso = THREE.MathUtils.smoothstep(1 - distancia, 0, 0.4);
        if (motion.primarios.includes(zona)) primaria = Math.max(primaria, peso);
        else if (motion.secundarios.includes(zona)) secundaria = Math.max(secundaria, peso);
      }
      color
        .copy(base)
        .lerp(secundario, secundaria)
        .lerp(destaque, primaria * 0.9);
      color.toArray(rgb, i * 3);
    }
    no.geometry.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    const anterior = no.material;
    no.material = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.06,
    });
    for (const material of Array.isArray(anterior) ? anterior : [anterior]) material.dispose();
    no.castShadow = true;
    no.receiveShadow = true;
    no.frustumCulled = false;
  });
}

function criarEquipamento(grupo: THREE.Group, personagem: THREE.Object3D, tipo: string) {
  const maoE = personagem.getObjectByName("hand_l")!;
  const maoD = personagem.getObjectByName("hand_r")!;
  const material = new THREE.MeshStandardMaterial({
    color: "#a9b1bd",
    roughness: 0.35,
    metalness: 0.7,
  });
  const placa = new THREE.MeshStandardMaterial({
    color: "#303946",
    roughness: 0.65,
    metalness: 0.15,
  });
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  const eixoX = new THREE.Vector3(1, 0, 0);
  const palma = new THREE.Vector3(0, 0.07, 0.018);
  const barra = new THREE.Group();
  barra.name = "Barra";
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.25, 16), material);
  eixo.rotation.z = Math.PI / 2;
  barra.add(eixo);
  for (const sinal of [-1, 1]) {
    const anilha = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 32), placa);
    anilha.rotation.z = Math.PI / 2;
    anilha.position.x = sinal * 0.51;
    barra.add(anilha);
  }
  barra.traverse((no) => {
    if (no instanceof THREE.Mesh) no.castShadow = true;
  });
  grupo.add(barra);
  if (tipo === "supino") {
    const banco = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 1.02), placa);
    banco.position.set(0, 0.4385, -0.18);
    banco.castShadow = banco.receiveShadow = true;
    grupo.add(banco);
    for (const z of [-0.54, 0.2]) {
      const pe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.06), material);
      pe.position.set(0, 0.19, z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.035, 0.09), placa);
      base.position.set(0, 0.018, z);
      grupo.add(pe, base);
    }
  }
  return () => {
    maoE.localToWorld(a.copy(palma));
    maoD.localToWorld(b.copy(palma));
    grupo.worldToLocal(a);
    grupo.worldToLocal(b);
    barra.position.copy(a).add(b).multiplyScalar(0.5);
    barra.quaternion.setFromUnitVectors(eixoX, b.sub(a).normalize());
  };
}

export async function carregarPiloto(motion: Motion, cor: string): Promise<AtorMotion> {
  const config = PILOTOS[motion.id];
  if (!config) throw new Error("Exercício fora do piloto");
  const [bytes, dados] = await Promise.all([obterModelo(), obterClipes()]);
  let personagem: THREE.Group | undefined;
  let grupo: THREE.Group | undefined;
  try {
    const gltf = await new GLTFLoader().parseAsync(bytes.slice(0), "");
    personagem = gltf.scene;
    if (!Array.isArray(dados)) throw new Error("Biblioteca inválida");
    const json = dados.find((c) => c?.name === config.clipe);
    if (!json) throw new Error("Clipe indisponível");
    const clipe = THREE.AnimationClip.parse(json);
    validarClipe(clipe, personagem);
    aplicarDestaques(personagem, motion, cor);
    grupo = new THREE.Group();
    grupo.add(personagem);
    const cena = grupo;
    const raiz = personagem;
    const mixer = new THREE.AnimationMixer(raiz);
    mixer.clipAction(clipe).play();
    const atualizarEquipamento =
      config.equipamento === "nenhum"
        ? () => {}
        : criarEquipamento(grupo, personagem, config.equipamento);
    return {
      grupo: cena,
      duracao: clipe.duration,
      amostrar(tempo) {
        mixer.setTime(((tempo % clipe.duration) + clipe.duration) % clipe.duration);
        cena.updateMatrixWorld(true);
        atualizarEquipamento();
      },
      dispose() {
        mixer.stopAllAction();
        mixer.uncacheRoot(raiz);
        liberarGrupo(cena);
      },
    };
  } catch (erro) {
    modelo = clipes = undefined;
    if (grupo) liberarGrupo(grupo);
    else if (personagem) liberarGrupo(personagem);
    throw erro;
  }
}
