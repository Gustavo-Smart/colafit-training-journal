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
 *   pegada gira a mão e muda onde a palma fica, IK e pegada se alternam algumas vezes. Dentro do
 *   laço a pegada só gira a mão; a torção do antebraço (metade da torção total) é aplicada uma
 *   vez, depois do laço, para não acumular a cada iteração (ver `aplicarPegada`);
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

// Rascunhos reaproveitados entre chamadas: o solver é síncrono e não reentrante.
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const desloc = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const qAlvo = new THREE.Quaternion();
const lixoPosicao = new THREE.Vector3();
const lixoEscala = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
/** Osso vazio que ocupa `membro` fora de uma chamada, para não reter o personagem. */
const SEM_OSSO = new THREE.Bone();
/** Argumentos de `resolverMembro`, preenchidos a cada uso (alvo e polo são deste módulo). */
const membro: Parameters<typeof resolverMembro>[0] = {
  raiz: SEM_OSSO,
  meio: SEM_OSSO,
  ponta: SEM_OSSO,
  alvo: new THREE.Vector3(),
  polo: new THREE.Vector3(),
};

/** Rotação de mundo de `o`, atualizando antes a cadeia de matrizes até a raiz. */
function rotacaoMundo(o: THREE.Object3D, saida: THREE.Quaternion) {
  o.updateWorldMatrix(true, false);
  o.matrixWorld.decompose(lixoPosicao, saida, lixoEscala);
  return saida;
}

/** Define a rotação de mundo de um osso (os filhos acompanham pela hierarquia). */
function girarMundo(osso: THREE.Object3D, mundo: THREE.Quaternion) {
  rotacaoMundo(osso.parent!, q2).invert();
  osso.quaternion.copy(q2).multiply(mundo);
  osso.updateWorldMatrix(false, true);
}

function posicaoMundo(o: THREE.Object3D, saida: THREE.Vector3) {
  o.updateWorldMatrix(true, false);
  return saida.setFromMatrixPosition(o.matrixWorld);
}

function resolverMao(
  ctx: ContextoContatos,
  equipamento: EquipamentoCena,
  contato: Contato,
  lado: Lado,
  frente: THREE.Vector3,
  cima: THREE.Vector3,
  lateral: THREE.Vector3,
) {
  const s = OSSO_LADO[lado];
  const ponto = equipamento.ponto(contato.peca, contato.ponto);
  membro.raiz = ctx.osso(`upperarm_${s}`);
  membro.meio = ctx.osso(`lowerarm_${s}`);
  membro.ponta = ctx.osso(`hand_${s}`);
  const palma = ctx.palma(lado);
  // Cotovelo para baixo e para fora, no referencial do tronco.
  posicaoMundo(membro.raiz, membro.polo)
    .addScaledVector(cima, -ALCANCE_POLO)
    .addScaledVector(lateral, (lado === "e" ? 1 : -1) * ALCANCE_POLO * 0.5);
  const pegada: Parameters<typeof aplicarPegada>[0] = {
    personagem: ctx.personagem,
    lado: s,
    eixo: ponto.eixo,
    tipo: contato.pegada ?? "pronada",
    raio: ponto.raio,
    referencia: cima,
    frente,
    repouso: ctx.repouso,
    torcerAntebraco: false,
  };
  for (let i = 0; i < ITERACOES_MAO; i++) {
    // O alvo do punho é o ponto menos o deslocamento atual punho → palma.
    posicaoMundo(palma, desloc).sub(posicaoMundo(membro.ponta, v1));
    membro.alvo.copy(ponto.posicao).sub(desloc);
    resolverMembro(membro);
    // Só a mão gira: a torção do antebraço acumularia a cada iteração.
    aplicarPegada(pegada);
    if (posicaoMundo(palma, v1).distanceTo(ponto.posicao) < CONVERGIDO) break;
  }
  // Metade da torção para o antebraço, uma vez só: a mão chega à mesma orientação de mundo e o
  // giro em torno do eixo cotovelo → punho não move o punho, então a palma não sai do lugar.
  pegada.torcerAntebraco = true;
  aplicarPegada(pegada);
  return posicaoMundo(palma, v1).distanceTo(ponto.posicao);
}

/** Prepara `membro` com a perna do lado `lado`, com o joelho para a frente do corpo. */
function prepararPerna(ctx: ContextoContatos, lado: Lado, frente: THREE.Vector3) {
  const s = OSSO_LADO[lado];
  membro.raiz = ctx.osso(`thigh_${s}`);
  membro.meio = ctx.osso(`calf_${s}`);
  membro.ponta = ctx.osso(`foot_${s}`);
  posicaoMundo(membro.raiz, membro.polo).addScaledVector(frente, ALCANCE_POLO);
}

function resolverPe(
  ctx: ContextoContatos,
  equipamento: EquipamentoCena,
  contato: Contato,
  lado: Lado,
  frente: THREE.Vector3,
) {
  const ponto = equipamento.ponto(contato.peca, contato.ponto);
  prepararPerna(ctx, lado, frente);
  const pe = membro.ponta;
  const sola = ctx.sola(lado);
  // Sola alinhada à normal: o "cima" atual do pé (normal da sola) gira até a normal do ponto.
  rotacaoMundo(pe, q1);
  v1.copy(Y)
    .applyQuaternion(q2.copy(ctx.repousoMundo(pe)).invert())
    .applyQuaternion(q1)
    .normalize();
  qAlvo.setFromUnitVectors(v1, v2.copy(ponto.normal).normalize()).multiply(q1);
  girarMundo(pe, qAlvo);
  // O alvo do osso do pé é o ponto menos o deslocamento pé → sola (fixo com a sola alinhada).
  posicaoMundo(sola, desloc).sub(posicaoMundo(pe, v1));
  membro.alvo.copy(ponto.posicao).sub(desloc);
  resolverMembro(membro);
  girarMundo(pe, qAlvo);
  return posicaoMundo(sola, v1).distanceTo(ponto.posicao);
}

function resolverTornozelo(
  ctx: ContextoContatos,
  equipamento: EquipamentoCena,
  contato: Contato,
  lado: Lado,
  frente: THREE.Vector3,
) {
  const ponto = equipamento.ponto(contato.peca, contato.ponto);
  prepararPerna(ctx, lado, frente);
  membro.alvo.copy(ponto.posicao).addScaledVector(ponto.normal, contato.folga ?? 0);
  resolverMembro(membro);
  return posicaoMundo(membro.ponta, v1).distanceTo(membro.alvo);
}

/** Ponto do corpo que toca o chão: palma, sola, osso do pé ou pelve. */
function pontoNoChao(ctx: ContextoContatos, parte: ParteContato, saida: THREE.Vector3) {
  const lado = ladoDe(parte);
  if (!lado) return posicaoMundo(ctx.osso("pelvis"), saida);
  if (parte.startsWith("mao")) return posicaoMundo(ctx.palma(lado), saida);
  if (parte.startsWith("pe")) return posicaoMundo(ctx.sola(lado), saida);
  return posicaoMundo(ctx.osso(`foot_${OSSO_LADO[lado]}`), saida);
}

/**
 * |afastamento da pelve ao apoio, ao longo da normal, − folga|. Nas costas também se mede a
 * partir da pelve: o equipamento põe o ponto a DESLOC_COSTAS ao longo do "cima" da raiz, que é
 * perpendicular à normal do encosto, então esse deslocamento não muda a projeção (e somá-lo pelo
 * "cima" do tronco criaria erro falso com o tronco inclinado).
 */
function medirApoio(ctx: ContextoContatos, equipamento: EquipamentoCena, contato: Contato) {
  const ponto = equipamento.ponto(contato.peca, contato.ponto);
  const folga = contato.folga ?? (contato.parte === "costas" ? FOLGA_ENCOSTO : FOLGA_ASSENTO);
  const afastamento = posicaoMundo(ctx.osso("pelvis"), v1).sub(ponto.posicao).dot(ponto.normal);
  return Math.abs(afastamento - folga);
}

export function resolverContatos(
  ctx: ContextoContatos,
  montagem: Montagem,
  equipamento: EquipamentoCena,
): ErroContato[] {
  ctx.personagem.updateWorldMatrix(true, true);
  const { frente, cima, lateral } = ctx.referencia();

  const erros: ErroContato[] = [];
  for (const contato of montagem.contatos) {
    const lado = ladoDe(contato.parte);
    let erro: number;
    if (contato.peca === PECA_CHAO) erro = Math.abs(pontoNoChao(ctx, contato.parte, v1).y);
    else if (!lado) erro = medirApoio(ctx, equipamento, contato);
    else if (contato.parte.startsWith("mao"))
      erro = resolverMao(ctx, equipamento, contato, lado, frente, cima, lateral);
    else if (contato.parte.startsWith("pe"))
      erro = resolverPe(ctx, equipamento, contato, lado, frente);
    else erro = resolverTornozelo(ctx, equipamento, contato, lado, frente);
    erros.push({ contato, erro });
  }
  membro.raiz = membro.meio = membro.ponta = SEM_OSSO;
  return erros;
}
