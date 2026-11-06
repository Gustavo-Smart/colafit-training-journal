import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { amostrarPose } from "@/lib/motions/pose";
import type { Motion } from "@/lib/motions/tipos";
import { criarManequim, type Manequim } from "./manequim";
import { aplicarDestaques, liberarGrupo, obterModelo, type AtorMotion } from "./piloto";

/**
 * Anima o personagem `atleta.glb` com a pose de qualquer motion do catálogo.
 *
 * Em vez de um clipe pronto por exercício, um manequim oculto (mesmas proporções do atleta)
 * calcula a pose por cinemática direta e os ossos do atleta copiam essa pose a cada quadro:
 * - pelve, coluna, cabeça, coxas, canelas e pés recebem a mesma rotação de mundo;
 * - os braços, que partem de uma pose em T, apontam para as mesmas direções do manequim.
 * O manequim também desenha os adereços (barra, banco, polia...), que seguem as palmas do atleta.
 */

const GRAU = Math.PI / 180;
const LADOS = [
  ["l", "e"],
  ["r", "d"],
] as const;
const DEDOS = ["index", "middle", "ring", "pinky"] as const;
const FALANGES = ["01", "02", "03"] as const;
const ADERECOS_DE_PEGADA = new Set([
  "barra",
  "halteres",
  "halter",
  "polia-alta",
  "polia-baixa",
  "barra-fixa",
  "paralelas",
  "bastao",
]);

const OSSOS_OBRIGATORIOS = [
  "pelvis",
  "spine_01",
  "spine_02",
  "spine_03",
  "neck_01",
  "Head",
  ...LADOS.flatMap(([s]) => [
    `upperarm_${s}`,
    `lowerarm_${s}`,
    `hand_${s}`,
    `thigh_${s}`,
    `calf_${s}`,
    `foot_${s}`,
    `ball_${s}`,
    `ball_leaf_${s}`,
  ]),
];

interface Repouso {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  wq: THREE.Quaternion;
  wp: THREE.Vector3;
}

export async function carregarAtleta(motion: Motion, cor: string): Promise<AtorMotion> {
  const bytes = await obterModelo();
  const personagem = (await new GLTFLoader().parseAsync(bytes.slice(0), "")).scene;
  let manequim: Manequim | undefined;
  let grupo: THREE.Group | undefined;
  try {
    personagem.updateMatrixWorld(true);
    const ossos = new Map<string, THREE.Bone>();
    personagem.traverse((n) => {
      if (n instanceof THREE.Bone) ossos.set(n.name, n);
    });
    const osso = (nome: string) => {
      const o = ossos.get(nome);
      if (!o) throw new Error(`Osso ausente: ${nome}`);
      return o;
    };
    for (const nome of OSSOS_OBRIGATORIOS) osso(nome);

    const repouso = new Map<string, Repouso>();
    for (const [nome, o] of ossos)
      repouso.set(nome, {
        p: o.position.clone(),
        q: o.quaternion.clone(),
        wq: o.getWorldQuaternion(new THREE.Quaternion()),
        wp: o.getWorldPosition(new THREE.Vector3()),
      });
    const rep = (nome: string) => repouso.get(nome)!;

    // Pontos de apoio (posição de repouso + raio) para assentar o corpo no chão.
    const sondas: { no: THREE.Object3D; raio: number }[] = [];
    const sonda = (pai: THREE.Bone, mundo: THREE.Vector3, raio: number) => {
      const no = new THREE.Object3D();
      no.position.copy(pai.worldToLocal(mundo.clone()));
      pai.add(no);
      sondas.push({ no, raio });
    };
    const maos = {} as Record<"e" | "d", THREE.Object3D>;
    for (const [s, chave] of LADOS) {
      const palma = new THREE.Object3D();
      palma.position.set(0, 0.07, 0.018);
      osso(`hand_${s}`).add(palma);
      sondas.push({ no: palma, raio: 0.045 });
      maos[chave] = palma;
      sonda(
        osso(`foot_${s}`),
        rep(`foot_${s}`)
          .wp.clone()
          .add(new THREE.Vector3(0, -0.06, -0.01)),
        0.03,
      );
      sonda(osso(`ball_${s}`), rep(`ball_${s}`).wp, 0.02);
      sonda(osso(`ball_leaf_${s}`), rep(`ball_leaf_${s}`).wp, 0.015);
      sonda(osso(`lowerarm_${s}`), rep(`lowerarm_${s}`).wp, 0.05);
      sonda(osso(`calf_${s}`), rep(`calf_${s}`).wp, 0.07);
    }
    sonda(
      osso("Head"),
      rep("Head")
        .wp.clone()
        .add(new THREE.Vector3(0, 0.075, 0)),
      0.1,
    );
    sonda(osso("spine_01"), rep("spine_01").wp, 0.12);
    sonda(osso("spine_03"), rep("spine_03").wp, 0.12);
    sonda(osso("pelvis"), rep("pelvis").wp, 0.12);

    aplicarDestaques(personagem, motion, cor);

    manequim = criarManequim();
    manequim.preparar(motion, cor);
    manequim.ocultarCorpo();
    manequim.definirMaos(maos.e, maos.d);
    manequim.grupo.traverse((n) => {
      if (n instanceof THREE.Mesh) n.castShadow = true;
    });
    grupo = new THREE.Group();
    grupo.add(manequim.grupo, personagem);
    const cena = grupo;
    const mq = manequim;
    const nos = mq.nos;

    const comPegada = motion.aderecos.some((a) => ADERECOS_DE_PEGADA.has(a));
    const soUmaMao = motion.aderecos.length > 0 && motion.aderecos.every((a) => a === "halter");
    const raizAtleta = osso("pelvis").parent!;
    const deslocamentoPelve = rep("pelvis")
      .wp.clone()
      .sub(rep("thigh_l").wp.clone().add(rep("thigh_r").wp).multiplyScalar(0.5));
    const comprimentoBraco = rep("lowerarm_l").wp.distanceTo(rep("upperarm_l").wp);
    const comprimentoAntebraco = rep("hand_l").wp.distanceTo(rep("lowerarm_l").wp);

    // Reaproveitados a cada quadro para não gerar lixo.
    const q1 = new THREE.Quaternion();
    const q2 = new THREE.Quaternion();
    const q3 = new THREE.Quaternion();
    const q4 = new THREE.Quaternion();
    const qRaiz = new THREE.Quaternion();
    const qTronco = new THREE.Quaternion();
    const identidade = new THREE.Quaternion();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const v3 = new THREE.Vector3();
    const v4 = new THREE.Vector3();
    const alvoCotovelo = new THREE.Vector3();
    const alvoPunho = new THREE.Vector3();
    const dirBraco = new THREE.Vector3();
    const dirAntebraco = new THREE.Vector3();
    const euler = new THREE.Euler();

    const reiniciar = () => {
      for (const [nome, o] of ossos) {
        const r = rep(nome);
        o.position.copy(r.p);
        o.quaternion.copy(r.q);
      }
    };
    /** Define a rotação de mundo de um osso; os filhos acompanham pela hierarquia. */
    const girarMundo = (nome: string, mundo: THREE.Quaternion) => {
      const o = osso(nome);
      o.parent!.getWorldQuaternion(q4).invert();
      o.quaternion.copy(q4).multiply(mundo);
    };
    /** Rotação de mundo = delta do manequim (em pé = identidade) aplicado à pose de repouso. */
    const copiarDelta = (nome: string, delta: THREE.Quaternion) => {
      q3.copy(delta).multiply(rep(nome).wq);
      girarMundo(nome, q3);
    };
    /** Gira `nome` para que o osso filho aponte para `alvo`. */
    const mirar = (nome: string, filho: string, alvo: THREE.Vector3) => {
      const o = osso(nome);
      o.getWorldPosition(v1);
      osso(filho).getWorldPosition(v2);
      v2.sub(v1).normalize();
      v3.copy(alvo).sub(v1).normalize();
      q1.setFromUnitVectors(v2, v3);
      o.getWorldQuaternion(q2);
      girarMundo(nome, q1.multiply(q2));
    };
    const curvarDedos = (lado: string, graus: number) => {
      const sinal = lado === "l" ? 1 : -1;
      euler.set(0, 0, sinal * graus * GRAU);
      q1.setFromEuler(euler);
      for (const dedo of DEDOS)
        for (const falange of FALANGES) {
          const nome = `${dedo}_${falange}_${lado}`;
          const o = ossos.get(nome);
          if (o) o.quaternion.copy(rep(nome).q).multiply(q1);
        }
    };

    const amostrar = (tempo: number) => {
      const pose = amostrarPose(motion, tempo);
      mq.aplicar(pose, motion);
      raizAtleta.updateWorldMatrix(true, false);
      reiniciar();

      // Pelve: mesma rotação e mesmo ponto de quadril do manequim.
      nos.raiz.getWorldQuaternion(qRaiz);
      nos.raiz.getWorldPosition(v4);
      if (motion.ancora === "chao") v4.y -= pose.salto;
      v1.copy(deslocamentoPelve).applyQuaternion(qRaiz);
      osso("pelvis").position.copy(raizAtleta.worldToLocal(v4.add(v1)));
      copiarDelta("pelvis", qRaiz);

      // Coluna: a flexão/rotação do tronco é distribuída em três vértebras (acumulado).
      ["spine_01", "spine_02", "spine_03"].forEach((nome, k) => {
        q1.copy(identidade).slerp(nos.tronco.quaternion, (k + 1) / 3);
        copiarDelta(nome, q2.copy(qRaiz).multiply(q1));
      });
      nos.tronco.getWorldQuaternion(qTronco);
      q1.copy(identidade).slerp(nos.pescoco.quaternion, 0.5);
      copiarDelta("neck_01", q2.copy(qTronco).multiply(q1));
      copiarDelta("Head", q2.copy(qTronco).multiply(nos.pescoco.quaternion));

      for (const [s, chave] of LADOS) {
        const n = nos[chave];
        n.quadril.getWorldQuaternion(q1);
        copiarDelta(`thigh_${s}`, q1);
        n.joelho.getWorldQuaternion(q1);
        copiarDelta(`calf_${s}`, q1);
        n.pe.getWorldQuaternion(q1);
        copiarDelta(`foot_${s}`, q1);
      }

      // Braços: mesmas direções de braço e antebraço do manequim, com os comprimentos do atleta.
      for (const [s, chave] of LADOS) {
        const n = nos[chave];
        n.ombro.getWorldPosition(v1);
        n.cotovelo.getWorldPosition(v2);
        n.mao.getWorldPosition(v3);
        dirBraco.copy(v2).sub(v1).normalize();
        dirAntebraco.copy(v3).sub(v2).normalize();
        osso(`upperarm_${s}`).getWorldPosition(alvoCotovelo);
        alvoCotovelo.addScaledVector(dirBraco, comprimentoBraco);
        alvoPunho.copy(alvoCotovelo).addScaledVector(dirAntebraco, comprimentoAntebraco);
        mirar(`upperarm_${s}`, `lowerarm_${s}`, alvoCotovelo);
        mirar(`lowerarm_${s}`, `hand_${s}`, alvoPunho);
        const grip = comPegada && (!soUmaMao || chave === "e") ? 70 : 15;
        curvarDedos(s, grip);
      }

      // Em apoio no chão, o corpo (e não o manequim) é quem encosta: assenta pelos pontos do atleta.
      if (motion.ancora === "chao") {
        cena.updateMatrixWorld(true);
        let minimo = Infinity;
        for (const sd of sondas) {
          sd.no.getWorldPosition(v1);
          minimo = Math.min(minimo, v1.y - sd.raio);
        }
        const pelve = osso("pelvis");
        pelve.getWorldPosition(v1);
        v1.y += pose.salto - minimo;
        pelve.position.copy(raizAtleta.worldToLocal(v1));
      }
      cena.updateMatrixWorld(true);
      mq.atualizarAderecos(motion);
    };

    return {
      grupo: cena,
      duracao: motion.duracao,
      amostrar,
      dispose() {
        mq.dispose();
        liberarGrupo(cena);
      },
    };
  } catch (erro) {
    manequim?.dispose();
    liberarGrupo(grupo ?? personagem);
    throw erro;
  }
}
