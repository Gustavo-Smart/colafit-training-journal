import * as THREE from "three";
import { PECA_CHAO, type Contato, type Montagem, type ParteContato } from "@/lib/motions/montagem";
import { FOLGA_ASSENTO, FOLGA_ENCOSTO, type EquipamentoCena } from "./equipamento";
import { resolverMembro } from "./ik";
import { aplicarPegada } from "./pegada";

/**
 * Resolve os contatos de uma montagem: leva mãos e pés aos pontos do equipamento por IK de dois
 * ossos e mede o erro de cada contato.
 *
 * - `maoE`/`maoD`: IK do braço até o ponto (o alvo é a palma), depois `aplicarPegada`. Como a
 *   pegada gira a mão e muda onde a palma fica, IK e pegada se alternam algumas vezes;
 * - `peE`/`peD` numa peça: a sola é alinhada à normal do ponto e a IK da perna leva a sola ao
 *   ponto, com o joelho para a frente do corpo;
 * - `tornozeloE`/`tornozeloD`: IK da perna até `ponto + normal · folga`, usando o osso do pé;
 * - `quadril`, `costas` e qualquer contato com o chão (`PECA_CHAO`) só são medidos. Sem `folga`
 *   no contato, `quadril` usa FOLGA_ASSENTO e `costas` usa FOLGA_ENCOSTO (as do equipamento).
 *
 * Os vetores de referência (`frente`, `cima`, `lateral`, este para o lado E, +x do corpo) são do
 * tronco, no mundo. Lado E do contato = osso `_l`, lado D = osso `_r`.
 */

export interface ContextoContatos {
  osso(nome: string): THREE.Bone;
  personagem: THREE.Object3D;
  palma(lado: "e" | "d"): THREE.Object3D;
  sola(lado: "e" | "d"): THREE.Object3D;
  referencia(): { frente: THREE.Vector3; cima: THREE.Vector3; lateral: THREE.Vector3 };
  /** Rotação local de repouso de um osso (repassada a `aplicarPegada`). */
  repouso(osso: THREE.Object3D): THREE.Quaternion;
  /** Rotação de mundo de repouso de um osso (o "cima" do pé em repouso é a normal da sola). */
  repousoMundo(osso: THREE.Object3D): THREE.Quaternion;
}

export interface ErroContato {
  contato: Contato;
  erro: number;
}

/** Máximo de iterações de IK + pegada por mão (a pegada desloca a palma em relação ao punho). */
const ITERACOES_MAO = 8;
/** Erro (m) da palma abaixo do qual a iteração para. */
const CONVERGIDO = 1e-4;
/** Distância (m) do polo à raiz do membro. */
const ALCANCE_POLO = 0.5;

type Lado = "e" | "d";
const OSSO_LADO: Record<Lado, "l" | "r"> = { e: "l", d: "r" };

function ladoDe(parte: ParteContato): Lado | undefined {
  if (parte.endsWith("E")) return "e";
  if (parte.endsWith("D")) return "d";
  return undefined;
}

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const alvo = new THREE.Vector3();
const polo = new THREE.Vector3();
const desloc = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const qAlvo = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

/** Define a rotação de mundo de um osso (os filhos acompanham pela hierarquia). */
function girarMundo(osso: THREE.Object3D, mundo: THREE.Quaternion) {
  osso.parent!.updateWorldMatrix(true, false);
  osso.parent!.getWorldQuaternion(q2).invert();
  osso.quaternion.copy(q2).multiply(mundo);
  osso.updateWorldMatrix(false, true);
}

function posicaoMundo(o: THREE.Object3D, saida: THREE.Vector3) {
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(saida);
}

export function resolverContatos(
  ctx: ContextoContatos,
  montagem: Montagem,
  equipamento: EquipamentoCena,
): ErroContato[] {
  ctx.personagem.updateWorldMatrix(true, true);
  const { frente, cima, lateral } = ctx.referencia();

  const resolverMao = (contato: Contato, lado: Lado) => {
    const s = OSSO_LADO[lado];
    const ponto = equipamento.ponto(contato.peca, contato.ponto);
    const raiz = ctx.osso(`upperarm_${s}`);
    const meio = ctx.osso(`lowerarm_${s}`);
    const ponta = ctx.osso(`hand_${s}`);
    const palma = ctx.palma(lado);
    // Cotovelo para baixo e para fora, no referencial do tronco.
    posicaoMundo(raiz, polo)
      .addScaledVector(cima, -ALCANCE_POLO)
      .addScaledVector(lateral, (lado === "e" ? 1 : -1) * ALCANCE_POLO * 0.5);
    for (let i = 0; i < ITERACOES_MAO; i++) {
      // O alvo do punho é o ponto menos o deslocamento atual punho → palma.
      posicaoMundo(palma, desloc).sub(posicaoMundo(ponta, v1));
      alvo.copy(ponto.posicao).sub(desloc);
      resolverMembro({ raiz, meio, ponta, alvo, polo });
      aplicarPegada({
        personagem: ctx.personagem,
        lado: s,
        eixo: ponto.eixo,
        tipo: contato.pegada ?? "pronada",
        raio: ponto.raio,
        referencia: cima,
        frente,
        repouso: ctx.repouso,
      });
      if (posicaoMundo(palma, v1).distanceTo(ponto.posicao) < CONVERGIDO) break;
    }
    return posicaoMundo(palma, v1).distanceTo(ponto.posicao);
  };

  const pernaDe = (lado: Lado) => {
    const s = OSSO_LADO[lado];
    const raiz = ctx.osso(`thigh_${s}`);
    // Joelho para a frente do corpo.
    posicaoMundo(raiz, polo).addScaledVector(frente, ALCANCE_POLO);
    return { raiz, meio: ctx.osso(`calf_${s}`), ponta: ctx.osso(`foot_${s}`) };
  };

  const resolverPe = (contato: Contato, lado: Lado) => {
    const ponto = equipamento.ponto(contato.peca, contato.ponto);
    const perna = pernaDe(lado);
    const pe = perna.ponta;
    const sola = ctx.sola(lado);
    // Sola alinhada à normal: o "cima" atual do pé (normal da sola) gira até a normal do ponto.
    pe.updateWorldMatrix(true, false);
    pe.getWorldQuaternion(q1);
    v1.copy(Y)
      .applyQuaternion(q2.copy(ctx.repousoMundo(pe)).invert())
      .applyQuaternion(q1)
      .normalize();
    qAlvo.setFromUnitVectors(v1, v2.copy(ponto.normal).normalize()).multiply(q1);
    girarMundo(pe, qAlvo);
    // O alvo do osso do pé é o ponto menos o deslocamento pé → sola (fixo com a sola alinhada).
    posicaoMundo(sola, desloc).sub(posicaoMundo(pe, v1));
    alvo.copy(ponto.posicao).sub(desloc);
    resolverMembro({ ...perna, alvo, polo });
    girarMundo(pe, qAlvo);
    return posicaoMundo(sola, v1).distanceTo(ponto.posicao);
  };

  const resolverTornozelo = (contato: Contato, lado: Lado) => {
    const ponto = equipamento.ponto(contato.peca, contato.ponto);
    const perna = pernaDe(lado);
    alvo.copy(ponto.posicao).addScaledVector(ponto.normal, contato.folga ?? 0);
    resolverMembro({ ...perna, alvo, polo });
    return posicaoMundo(perna.ponta, v1).distanceTo(alvo);
  };

  /** Ponto do corpo que toca o chão: palma, sola, osso do pé ou pelve. */
  const pontoNoChao = (parte: ParteContato, saida: THREE.Vector3) => {
    const lado = ladoDe(parte);
    if (!lado) return posicaoMundo(ctx.osso("pelvis"), saida);
    if (parte.startsWith("mao")) return posicaoMundo(ctx.palma(lado), saida);
    if (parte.startsWith("pe")) return posicaoMundo(ctx.sola(lado), saida);
    return posicaoMundo(ctx.osso(`foot_${OSSO_LADO[lado]}`), saida);
  };

  /**
   * |afastamento da pelve ao apoio, ao longo da normal, − folga|. Nas costas também se mede a
   * partir da pelve: o equipamento põe o ponto a DESLOC_COSTAS ao longo do "cima" da raiz, que é
   * perpendicular à normal do encosto, então esse deslocamento não muda a projeção (e somá-lo pelo
   * "cima" do tronco criaria erro falso com o tronco inclinado).
   */
  const medirApoio = (contato: Contato) => {
    const ponto = equipamento.ponto(contato.peca, contato.ponto);
    const folga = contato.folga ?? (contato.parte === "costas" ? FOLGA_ENCOSTO : FOLGA_ASSENTO);
    const afastamento = posicaoMundo(ctx.osso("pelvis"), v1).sub(ponto.posicao).dot(ponto.normal);
    return Math.abs(afastamento - folga);
  };

  const erros: ErroContato[] = [];
  for (const contato of montagem.contatos) {
    const lado = ladoDe(contato.parte);
    let erro: number;
    if (contato.peca === PECA_CHAO) erro = Math.abs(pontoNoChao(contato.parte, v1).y);
    else if (!lado) erro = medirApoio(contato);
    else if (contato.parte.startsWith("mao")) erro = resolverMao(contato, lado);
    else if (contato.parte.startsWith("pe")) erro = resolverPe(contato, lado);
    else erro = resolverTornozelo(contato, lado);
    erros.push({ contato, erro });
  }
  return erros;
}
