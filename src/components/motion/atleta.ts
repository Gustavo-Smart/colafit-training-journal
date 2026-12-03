import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PECA_CHAO, validarMontagem } from "@/lib/motions/montagem";
import { amostrarPose } from "@/lib/motions/pose";
import type { Motion } from "@/lib/motions/tipos";
import { resolverContatos, type ContextoContatos, type ErroContato } from "./contatos";
import { criarEquipamento, type EquipamentoCena } from "./equipamento";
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

const BARRAS = new Set(["barra", "bastao", "polia-alta", "polia-baixa"]);
/** Distância mínima (m) entre o ponto de pegada e a superfície do corpo. */
const FOLGA_ADERECO = 0.03;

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

export interface AtorAtleta extends AtorMotion {
  /**
   * Quanto (m) os pontos de pegada dos adereços entram no corpo, na pose atual. Só mede barra,
   * halteres e polias, a partir de `motion.aderecos`; máquinas (leg press, extensora) não têm
   * geometria de colisão e dão sempre 0 (pendência da etapa 2).
   */
  penetracao(): number;
  /** Erro (m) de cada contato da montagem no último `amostrar`; vazio sem `montagem`. */
  erroContatos(): readonly ErroContato[];
  /** Equipamento fixo da montagem (ausente sem `montagem`). */
  equipamento: EquipamentoCena | undefined;
}

export async function carregarAtleta(motion: Motion, cor: string): Promise<AtorAtleta> {
  const bytes = await obterModelo();
  const personagem = (await new GLTFLoader().parseAsync(bytes.slice(0), "")).scene;
  let manequim: Manequim | undefined;
  let grupo: THREE.Group | undefined;
  let equipamento: EquipamentoCena | undefined;
  try {
    const montagem = motion.montagem;
    if (montagem) validarMontagem(montagem);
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
      palma.position.set(0, 0.07, 0);
      osso(`hand_${s}`).add(palma);
      sondas.push({ no: palma, raio: 0.045 });
      palma.name = `palma_${s}`;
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

    // Com montagem, a sola (borda de baixo do pé) é o ponto de contato do pé.
    const solas = {} as Record<"e" | "d", THREE.Object3D>;
    if (montagem) {
      for (const [s, chave] of LADOS) {
        const sola = new THREE.Object3D();
        sola.name = `sola_${s}`;
        sola.position.copy(
          osso(`foot_${s}`).worldToLocal(
            rep(`foot_${s}`)
              .wp.clone()
              .add(new THREE.Vector3(0, -0.09, -0.01)),
          ),
        );
        osso(`foot_${s}`).add(sola);
        solas[chave] = sola;
      }
    }

    manequim = criarManequim();
    // Com montagem, o equipamento fixo substitui os adereços do manequim.
    manequim.preparar(montagem ? { ...motion, aderecos: [] } : motion, cor);
    manequim.ocultarCorpo();
    // Na mão do atleta o antebraço aponta pelo eixo +y local (do punho para os dedos).
    manequim.definirMaos(maos.e, maos.d, new THREE.Vector3(0, 1, 0));
    manequim.grupo.traverse((n) => {
      if (n instanceof THREE.Mesh) n.castShadow = true;
    });
    grupo = new THREE.Group();
    grupo.add(manequim.grupo, personagem);
    if (montagem) {
      equipamento = criarEquipamento(montagem);
      grupo.add(equipamento.grupo);
      // `validarMontagem` só conhece os pontos por tipo de peça; os que dependem das opções da
      // peça (ex.: `quadril` só em polia com assento) falham aqui, no carregamento, e não a cada
      // quadro dentro de `amostrar`.
      for (const c of montagem.contatos)
        if (c.peca !== PECA_CHAO) equipamento.ponto(c.peca, c.ponto);
    }
    const equip = equipamento;
    const cena = grupo;
    const mq = manequim;
    const nos = mq.nos;

    const comPegada = motion.aderecos.some((a) => ADERECOS_DE_PEGADA.has(a));
    const comBarra = motion.aderecos.some((a) => BARRAS.has(a));
    const comHalteres = motion.aderecos.some((a) => a === "halteres" || a === "halter");
    const topoCabeca = new THREE.Object3D();
    topoCabeca.position.copy(
      osso("Head").worldToLocal(
        rep("Head")
          .wp.clone()
          .add(new THREE.Vector3(0, 0.17, 0)),
      ),
    );
    osso("Head").add(topoCabeca);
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
    const qMeia = new THREE.Quaternion();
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

    // Contorno aproximado do corpo (elipses ao longo de segmentos) para os adereços não o atravessarem.
    interface Segmento {
      a: THREE.Vector3;
      b: THREE.Vector3;
      meiaLargura: number;
      meiaProfundidade: number;
      tronco: boolean;
    }
    const segmento = (
      meiaLargura: number,
      meiaProfundidade: number,
      tronco: boolean,
    ): Segmento => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      meiaLargura,
      meiaProfundidade,
      tronco,
    });
    const coxas = segmento(0.19, 0.095, false);
    const canelas = segmento(0.16, 0.075, false);
    const pelvePeca = segmento(0.18, 0.125, false);
    const peito = segmento(0.19, 0.13, true);
    const cabeca = segmento(0.105, 0.115, true);
    const corpo = [coxas, canelas, pelvePeca, peito, cabeca];
    const eixoX = new THREE.Vector3();
    const eixoU = new THREE.Vector3();
    const eixoZ = new THREE.Vector3();
    const rel = new THREE.Vector3();
    const medio = (nomeL: string, nomeR: string, alvo: THREE.Vector3) => {
      osso(nomeL).getWorldPosition(alvo);
      osso(nomeR).getWorldPosition(v3);
      return alvo.add(v3).multiplyScalar(0.5);
    };
    const atualizarCorpo = () => {
      cena.updateMatrixWorld(true);
      const quadril = medio("thigh_l", "thigh_r", coxas.b);
      pelvePeca.a.copy(quadril);
      medio("calf_l", "calf_r", coxas.a);
      canelas.b.copy(coxas.a);
      medio("foot_l", "foot_r", canelas.a);
      osso("spine_01").getWorldPosition(pelvePeca.b);
      peito.a.copy(pelvePeca.b);
      osso("neck_01").getWorldPosition(peito.b);
      cabeca.a.copy(peito.b);
      topoCabeca.getWorldPosition(cabeca.b);
    };
    /**
     * Empurra `ponto` para fora do corpo (com folga `folga`) e devolve o deslocamento aplicado.
     * Com `soFrente`, o ponto só anda no eixo frente-trás (uma barra não pode deslizar de lado).
     */
    const empurrar = (
      ponto: THREE.Vector3,
      folga: number,
      soFrente: boolean,
      saida: THREE.Vector3,
    ) => {
      saida.set(0, 0, 0);
      for (const sg of corpo) {
        eixoU.copy(sg.b).sub(sg.a);
        const comprimento = eixoU.length();
        if (comprimento < 1e-6) continue;
        eixoU.divideScalar(comprimento);
        const t = rel.copy(ponto).add(saida).sub(sg.a).dot(eixoU) / comprimento;
        if (t < 0 || t > 1) continue;
        const q = sg.tronco ? qTronco : qRaiz;
        eixoX.set(1, 0, 0).applyQuaternion(q);
        eixoX.addScaledVector(eixoU, -eixoX.dot(eixoU)).normalize();
        eixoZ.crossVectors(eixoX, eixoU).normalize();
        rel
          .copy(ponto)
          .add(saida)
          .sub(sg.a)
          .addScaledVector(eixoU, -t * comprimento);
        const dx = rel.dot(eixoX);
        const dz = rel.dot(eixoZ);
        const ax = sg.meiaLargura + folga;
        const az = sg.meiaProfundidade + folga;
        const e = (dx / ax) ** 2 + (dz / az) ** 2;
        if (e >= 1) continue;
        if (soFrente) {
          const alvoZ = (dz < 0 ? -1 : 1) * az * Math.sqrt(Math.max(0, 1 - (dx / ax) ** 2));
          saida.addScaledVector(eixoZ, alvoZ - dz);
        } else if (e < 1e-8) {
          saida.addScaledVector(eixoZ, az - dz);
        } else {
          const k = 1 / Math.sqrt(e) - 1;
          saida.addScaledVector(eixoX, dx * k).addScaledVector(eixoZ, dz * k);
        }
      }
      return saida;
    };

    const palmaE = new THREE.Vector3();
    const palmaD = new THREE.Vector3();
    const medioPalmas = new THREE.Vector3();
    const deslocE = new THREE.Vector3();
    const deslocD = new THREE.Vector3();
    const punho = new THREE.Vector3();
    const juntaCotovelo = new THREE.Vector3();
    const polo = new THREE.Vector3();
    const dirIK = new THREE.Vector3();
    const perp = new THREE.Vector3();

    /** Leva o punho ao alvo com IK de dois ossos, mantendo o plano de flexão atual do cotovelo. */
    const alcancar = (lado: string, alvo: THREE.Vector3) => {
      const braco = osso(`upperarm_${lado}`);
      braco.getWorldPosition(v1);
      osso(`lowerarm_${lado}`).getWorldPosition(polo);
      dirIK.copy(alvo).sub(v1);
      const distancia = THREE.MathUtils.clamp(
        dirIK.length(),
        Math.abs(comprimentoBraco - comprimentoAntebraco) + 1e-4,
        comprimentoBraco + comprimentoAntebraco - 1e-4,
      );
      dirIK.normalize();
      const ao =
        (comprimentoBraco ** 2 - comprimentoAntebraco ** 2 + distancia ** 2) / (2 * distancia);
      perp.copy(polo).sub(v1);
      perp.addScaledVector(dirIK, -perp.dot(dirIK));
      if (perp.lengthSq() < 1e-8) perp.set(0, 0, -1);
      perp.normalize();
      juntaCotovelo
        .copy(v1)
        .addScaledVector(dirIK, ao)
        .addScaledVector(perp, Math.sqrt(Math.max(0, comprimentoBraco ** 2 - ao ** 2)));
      mirar(`upperarm_${lado}`, `lowerarm_${lado}`, juntaCotovelo);
      mirar(`lowerarm_${lado}`, `hand_${lado}`, alvo);
    };

    /** Calcula quanto a barra (ponto médio das mãos) ou cada haltere precisa sair do corpo. */
    const medirInvasao = (folga: number) => {
      atualizarCorpo();
      maos.e.getWorldPosition(palmaE);
      maos.d.getWorldPosition(palmaD);
      deslocE.set(0, 0, 0);
      deslocD.set(0, 0, 0);
      if (comBarra) {
        medioPalmas.copy(palmaE).add(palmaD).multiplyScalar(0.5);
        empurrar(medioPalmas, folga, true, deslocE);
        deslocD.copy(deslocE);
      } else if (comHalteres) {
        empurrar(palmaE, folga, false, deslocE);
        if (!soUmaMao) empurrar(palmaD, folga, false, deslocD);
      }
    };
    /** Afasta os adereços do corpo: barra pelo ponto médio das mãos, halteres mão a mão. */
    const evitarCorpo = (folga: number) => {
      medirInvasao(folga);
      for (const [s, desl] of [
        ["l", deslocE],
        ["r", deslocD],
      ] as const) {
        if (desl.lengthSq() < 1e-8) continue;
        osso(`hand_${s}`).getWorldPosition(punho);
        alcancar(s, punho.add(desl));
      }
    };

    /** Gira o punho para que a linha dos nós dos dedos fique paralela ao cabo do adereço. */
    const alinharMao = (lado: string, chave: "e" | "d") => {
      if (!comPegada || (soUmaMao && chave === "d")) return;
      const mao = osso(`hand_${lado}`);
      const antebraco = osso(`lowerarm_${lado}`);
      antebraco.getWorldPosition(v1);
      mao.getWorldPosition(v2);
      const f = v2.sub(v1).normalize().clone();
      nos.tronco.getWorldQuaternion(q1);
      const lateral = new THREE.Vector3(1, 0, 0).applyQuaternion(q1);
      const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(q1);
      let cabo = comBarra ? lateral : motion.neutra ? frente : lateral;
      if (Math.abs(cabo.dot(f)) > 0.75) cabo = cabo === frente ? lateral : frente;
      cabo.addScaledVector(f, -cabo.dot(f)).normalize();
      mao.getWorldQuaternion(q2);
      const zAtual = new THREE.Vector3(0, 0, 1).applyQuaternion(q2);
      zAtual.addScaledVector(f, -zAtual.dot(f)).normalize();
      if (zAtual.dot(cabo) < 0) cabo.negate();
      q3.setFromUnitVectors(zAtual, cabo);
      // Metade da torção no antebraço e metade na mão, para não "torcer o doce" no punho.
      qMeia.copy(identidade).slerp(q3, 0.5);
      antebraco.getWorldQuaternion(q1);
      girarMundo(`lowerarm_${lado}`, q2.copy(qMeia).multiply(q1));
      mao.getWorldQuaternion(q1);
      girarMundo(`hand_${lado}`, q2.copy(qMeia).multiply(q1));
    };

    // Contatos da montagem: vetores do corpo vêm do tronco do manequim (frente +z, cima +y, E +x).
    const refPelve = new THREE.Vector3();
    const refRaizQ = new THREE.Quaternion();
    const refFrente = new THREE.Vector3();
    const refCima = new THREE.Vector3();
    const refLateral = new THREE.Vector3();
    let erros: readonly ErroContato[] = [];
    const contexto: ContextoContatos = {
      osso,
      personagem,
      palma: (lado) => maos[lado],
      sola: (lado) => solas[lado],
      referencia: () => ({
        frente: refFrente.set(0, 0, 1).applyQuaternion(qTronco),
        cima: refCima.set(0, 1, 0).applyQuaternion(qTronco),
        lateral: refLateral.set(1, 0, 0).applyQuaternion(qTronco),
      }),
      repouso: (o) => rep(o.name).q,
      repousoMundo: (o) => rep(o.name).wq,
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
      }
      // Com montagem, as mãos com contato são resolvidas depois, por `resolverContatos`.
      const pegadaLegada = comPegada && !montagem;
      if (pegadaLegada) {
        evitarCorpo(FOLGA_ADERECO);
        for (const [s, chave] of LADOS) alinharMao(s, chave);
      }
      for (const [s, chave] of LADOS) {
        curvarDedos(s, pegadaLegada && (!soUmaMao || chave === "e") ? 70 : 15);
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
      if (montagem && equip) {
        // Referência do equipamento: pelve já assentada e rotação da raiz, antes dos contatos.
        osso("pelvis").getWorldPosition(refPelve);
        refRaizQ.copy(qRaiz);
        const fase = tempo / motion.duracao;
        equip.aplicar(montagem.trajetoria(((fase % 1) + 1) % 1), {
          pelve: refPelve,
          raizQ: refRaizQ,
        });
        erros = resolverContatos(contexto, montagem, equip);
        cena.updateMatrixWorld(true);
      }
      mq.atualizarAderecos(motion);
    };

    return {
      grupo: cena,
      duracao: motion.duracao,
      amostrar,
      penetracao() {
        medirInvasao(0.01);
        return Math.max(deslocE.length(), deslocD.length());
      },
      erroContatos: () => erros,
      equipamento: equip,
      dispose() {
        mq.dispose();
        equip?.dispose();
        liberarGrupo(cena);
      },
    };
  } catch (erro) {
    equipamento?.dispose();
    manequim?.dispose();
    liberarGrupo(grupo ?? personagem);
    throw erro;
  }
}
