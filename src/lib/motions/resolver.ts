import { MOTION_POR_ID } from "./motions";
import type { Motion } from "./tipos";

/** Minúsculas, sem acentos, espaços e hífens normalizados: "Tríceps  Francês" → "triceps frances". */
export function normalizarNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9()/\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Regras em ordem de prioridade (a primeira que casar vence). Trabalham sobre o nome
 * normalizado, então variações como "leve", "pesado" ou "com halteres" caem na mesma regra —
 * e exercícios digitados livremente pelo usuário também são reconhecidos.
 */
const REGRAS: readonly (readonly [RegExp, string])[] = [
  // Mobilidade e alongamento ------------------------------------------------
  [/gato|camelo/, "gato-camelo"],
  [/toracica/, "rotacao-toracica"],
  [/mobilidade lombar|mobilidade de coluna/, "gato-camelo"],
  [/mobilidade de quadril|rotacao de quadril/, "rotacao-quadril"],
  [/manguito/, "manguito-elastico"],
  [/rotacao de ombros|bastao/, "ombros-bastao"],
  [/circulos|mobilidade de ombro|alongamento dinamico/, "circulos-bracos"],
  [/punho/, "rotacao-punho"],
  [/yoga/, "yoga-flow"],
  [/alongamento.*(posterior|cadeia)/, "along-posterior"],
  [/alongamento.*quadriceps/, "along-quadriceps"],
  [/alongamento.*triceps/, "along-triceps"],
  [/alongamento.*(cruzado|ombro)/, "along-braco-cruzado"],
  [/alongamento.*(peitoral|peito)/, "along-peitoral"],
  [/alongamento.*(biceps|antebraco)/, "along-biceps"],
  [/alongamento.*trapezio/, "along-trapezio"],
  [/alongamento.*lateral/, "along-lateral"],
  [/alongamento/, "along-posterior"],
  // Cardio -----------------------------------------------------------------
  [/bicicleta no ar/, "bicicleta-ar"],
  [/hiit|esteira|corrida/, "corrida"],
  [/bicicleta|bike/, "bicicleta"],
  [/caminhada/, "caminhada"],
  [/pular corda/, "pular-corda"],
  [/polichinelo/, "polichinelo"],
  [/burpee/, "burpee"],
  [/mountain/, "mountain-climber"],
  [/step|escada/, "step-up"],
  // Abdômen ----------------------------------------------------------------
  [/elevacao de pernas.*barra/, "elevacao-pernas-barra"],
  [/elevacao de pernas/, "elevacao-pernas"],
  [/abdominal.*polia/, "abdominal-polia"],
  [/abdominal.*obliquo|obliquo/, "abdominal-obliquo"],
  [/abdominal.*peso/, "abdominal-peso"],
  [/abdominal/, "abdominal"],
  [/prancha.*peso/, "prancha-peso"],
  [/prancha/, "prancha"],
  [/rotacao de tronco.*peso/, "rotacao-tronco-peso"],
  [/rotacao de tronco/, "rotacao-tronco"],
  // Peito ------------------------------------------------------------------
  [/crossover|crucifixo.*polia/, "crossover"],
  [/crucifixo invertido/, "crucifixo-invertido"],
  [/abertura de peito/, "crucifixo-chao"],
  [/crucifixo/, "crucifixo"],
  [/supino inclinado.*halter/, "supino-inclinado-halteres"],
  [/supino inclinado/, "supino-inclinado"],
  [/supino.*halter/, "supino-halteres"],
  [/supino/, "supino-reto"],
  [/flexao.*joelho/, "flexao-joelho"],
  [/flexao/, "flexao"],
  [/mergulho.*banco/, "mergulho-banco"],
  [/paralelas|mergulho/, "mergulho-paralelas"],
  // Costas -----------------------------------------------------------------
  [/pulldown|puxada/, "puxada-frente"],
  [/barra fixa/, "barra-fixa"],
  [/remada alta/, "remada-alta"],
  [/remada unilateral/, "remada-unilateral"],
  [/remada baixa|elastico/, "remada-baixa"],
  [/remada/, "remada-curvada"],
  [/encolhimento/, "encolhimento"],
  [/terra romeno|stiff/, "stiff"],
  [/levantamento terra/, "terra"],
  [/superman/, "superman"],
  // Ombros -----------------------------------------------------------------
  [/desenvolvimento.*(militar|barra)/, "desenvolvimento-barra"],
  [/desenvolvimento/, "desenvolvimento"],
  [/elevacao lateral/, "elevacao-lateral"],
  [/elevacao frontal/, "elevacao-frontal"],
  // Braços -----------------------------------------------------------------
  [/rosca scott/, "rosca-scott"],
  [/rosca concentrada/, "rosca-concentrada"],
  [/rosca martelo/, "rosca-martelo"],
  [/rosca alternada/, "rosca-alternada"],
  [/rosca/, "rosca-direta"],
  [/triceps.*(coice|kickback)/, "triceps-coice"],
  [/triceps frances/, "triceps-frances"],
  [/triceps testa/, "triceps-testa"],
  [/triceps/, "triceps-corda"],
  // Pernas -----------------------------------------------------------------
  [/agachamento.*salto/, "agachamento-salto"],
  [/agachamento.*halter/, "agachamento-halteres"],
  [/agachamento.*(livre|barra)/, "agachamento-barra"],
  [/agachamento/, "agachamento"],
  [/afundo.*barra/, "afundo-barra"],
  [/afundo/, "afundo"],
  [/leg press/, "leg-press"],
  [/extensora/, "cadeira-extensora"],
  [/flexora/, "cadeira-flexora"],
  [/panturrilha/, "panturrilha"],
  [/ponte de gluteo/, "ponte-gluteo"],
];

const cache = new Map<string, Motion | null>();

/** Motion correspondente ao nome de um exercício, ou `null` quando não há animação para ele. */
export function resolverMotion(nome: string): Motion | null {
  const chave = normalizarNome(nome);
  if (!chave) return null;
  if (cache.has(chave)) return cache.get(chave) ?? null;
  const regra = REGRAS.find(([padrao]) => padrao.test(chave));
  const motion = regra ? (MOTION_POR_ID.get(regra[1]) ?? null) : null;
  cache.set(chave, motion);
  return motion;
}
