import {
  PESOS_GRUPOS,
  REPETICOES_PADRAO,
  SERIES_PADRAO,
  type FocoPadrao,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
} from "./constantes";
import { normalizarSeries } from "./cargas";

/** [nome, séries, repetições] — formato compacto do catálogo curado. */
type Linha = [string, string, string];
type PoolPorGrupo = Record<GrupoMuscular, Linha[]>;

const CATALOGO: Record<FocoPadrao, PoolPorGrupo> = {
  geral: {
    Peito: [
      ["Supino reto", "3", "10-12"],
      ["Supino inclinado com halteres", "3", "10-12"],
      ["Crucifixo", "3", "12-15"],
      ["Flexão de braço", "3", "Até falha"],
    ],
    Costas: [
      ["Puxada frente", "3", "10-12"],
      ["Remada curvada", "3", "10-12"],
      ["Remada unilateral", "3", "10-12 cada"],
      ["Puxada supinada", "3", "10-12"],
    ],
    Pernas: [
      ["Agachamento livre", "3", "10-12"],
      ["Leg press", "3", "10-12"],
      ["Cadeira extensora", "3", "12-15"],
      ["Cadeira flexora", "3", "12-15"],
      ["Panturrilha em pé", "3", "15"],
    ],
    Ombros: [
      ["Desenvolvimento com halteres", "3", "10-12"],
      ["Elevação lateral", "3", "12-15"],
      ["Elevação frontal", "3", "12-15"],
      ["Remada alta", "3", "10-12"],
    ],
    Bíceps: [
      ["Rosca direta", "3", "10-12"],
      ["Rosca alternada", "3", "10-12"],
      ["Rosca martelo", "3", "10-12"],
      ["Rosca scott", "3", "10-12"],
    ],
    Tríceps: [
      ["Tríceps corda", "3", "10-12"],
      ["Tríceps testa", "3", "10-12"],
      ["Mergulho no banco", "3", "10-12"],
      ["Tríceps francês", "3", "10-12"],
    ],
    Abdômen: [
      ["Prancha", "3", "30-45s"],
      ["Abdominal supra", "3", "15-20"],
      ["Elevação de pernas", "3", "12-15"],
      ["Abdominal oblíquo", "3", "12-15 cada"],
    ],
    Cardio: [
      ["Esteira / caminhada rápida", "1", "20min"],
      ["Bicicleta ergométrica", "1", "15-20min"],
      ["Pular corda", "3", "2min"],
      ["Polichinelo", "3", "1min"],
    ],
    "Corpo inteiro": [
      ["Agachamento", "3", "12"],
      ["Flexão de braço", "3", "12"],
      ["Remada curvada", "3", "12"],
      ["Prancha", "3", "30s"],
    ],
  },
  emagrecimento: {
    Peito: [
      ["Flexão de braço", "3", "15-20"],
      ["Supino reto com halteres", "3", "15"],
      ["Crucifixo com halteres leves", "3", "15-20"],
      ["Burpee", "3", "12-15"],
    ],
    Costas: [
      ["Remada unilateral com halter", "3", "15"],
      ["Puxada frente", "3", "15"],
      ["Superman", "3", "15-20"],
      ["Remada em pé com elástico", "3", "20"],
    ],
    Pernas: [
      ["Agachamento com salto", "3", "15"],
      ["Afundo alternado", "3", "15 cada"],
      ["Cadeira extensora", "3", "15-20"],
      ["Corrida estacionária", "3", "1min"],
    ],
    Ombros: [
      ["Elevação lateral", "3", "15-20"],
      ["Desenvolvimento com halteres leve", "3", "15"],
      ["Remada alta", "3", "15"],
      ["Polichinelo com braços", "3", "30s"],
    ],
    Bíceps: [
      ["Rosca direta", "3", "15"],
      ["Rosca alternada", "3", "15"],
      ["Rosca martelo", "3", "15"],
      ["Rosca concentrada", "3", "15"],
    ],
    Tríceps: [
      ["Tríceps corda", "3", "15"],
      ["Mergulho no banco", "3", "15-20"],
      ["Tríceps testa", "3", "15"],
      ["Tríceps coice (kickback)", "3", "15"],
    ],
    Abdômen: [
      ["Prancha", "3", "30-45s"],
      ["Mountain climber", "3", "20"],
      ["Bicicleta no ar", "3", "20 cada"],
      ["Abdominal supra", "3", "20"],
    ],
    Cardio: [
      ["HIIT esteira ou bike (30s forte / 30s leve)", "6", "30s"],
      ["Pular corda", "4", "2min"],
      ["Burpee", "4", "15"],
      ["Corrida contínua", "1", "25-30min"],
    ],
    "Corpo inteiro": [
      ["Burpee", "4", "15"],
      ["Agachamento com salto", "4", "15"],
      ["Flexão de braço", "3", "15"],
      ["Mountain climber", "3", "20"],
    ],
  },
  hipertrofia: {
    Peito: [
      ["Supino reto", "4", "8-12"],
      ["Supino inclinado com halteres", "4", "8-12"],
      ["Crucifixo na polia", "3", "10-12"],
      ["Crossover", "3", "12-15"],
    ],
    Costas: [
      ["Puxada frente", "4", "8-12"],
      ["Remada curvada com barra", "4", "8-12"],
      ["Remada cavalinho", "3", "10-12"],
      ["Pulldown na polia alta", "3", "12-15"],
    ],
    Pernas: [
      ["Agachamento livre", "4", "8-12"],
      ["Leg press", "4", "10-12"],
      ["Cadeira extensora", "3", "12-15"],
      ["Stiff", "3", "10-12"],
      ["Panturrilha em pé", "4", "12-15"],
    ],
    Ombros: [
      ["Desenvolvimento com halteres", "4", "8-12"],
      ["Elevação lateral", "4", "12-15"],
      ["Crucifixo invertido", "3", "12-15"],
      ["Remada alta", "3", "10-12"],
    ],
    Bíceps: [
      ["Rosca direta com barra", "4", "8-12"],
      ["Rosca scott", "3", "10-12"],
      ["Rosca martelo", "3", "10-12"],
      ["Rosca concentrada", "3", "12-15"],
    ],
    Tríceps: [
      ["Tríceps corda", "4", "10-12"],
      ["Tríceps testa", "3", "10-12"],
      ["Tríceps francês", "3", "10-12"],
      ["Mergulho no banco com peso", "3", "10-12"],
    ],
    Abdômen: [
      ["Abdominal na polia", "4", "12-15"],
      ["Elevação de pernas na barra", "3", "10-12"],
      ["Prancha com peso", "3", "30-45s"],
      ["Abdominal oblíquo com peso", "3", "12-15"],
    ],
    Cardio: [
      ["Bicicleta ergométrica leve (aquecimento)", "1", "10min"],
      ["Escada / step", "3", "5min"],
      ["Caminhada inclinada", "1", "15min"],
    ],
    "Corpo inteiro": [
      ["Agachamento com halteres", "4", "10-12"],
      ["Supino com halteres", "4", "10-12"],
      ["Remada curvada", "4", "10-12"],
      ["Desenvolvimento com halteres", "3", "10-12"],
    ],
  },
  forca: {
    Peito: [
      ["Supino reto", "5", "4-6"],
      ["Supino inclinado com barra", "4", "4-6"],
      ["Flexão de braço com peso", "3", "6-8"],
      ["Paralelas (peito)", "3", "5-8"],
    ],
    Costas: [
      ["Levantamento terra", "5", "4-6"],
      ["Barra fixa", "4", "Até falha"],
      ["Remada curvada pesada", "4", "4-6"],
      ["Remada cavalinho", "3", "5-8"],
    ],
    Pernas: [
      ["Agachamento livre", "5", "4-6"],
      ["Levantamento terra romeno", "4", "5-6"],
      ["Leg press pesado", "4", "6-8"],
      ["Afundo com barra", "3", "6-8"],
    ],
    Ombros: [
      ["Desenvolvimento militar com barra", "5", "4-6"],
      ["Desenvolvimento com halteres pesado", "4", "5-6"],
      ["Remada alta", "3", "6-8"],
      ["Encolhimento com barra", "3", "6-8"],
    ],
    Bíceps: [
      ["Rosca direta pesada", "4", "5-6"],
      ["Rosca martelo pesada", "3", "6-8"],
      ["Rosca Scott pesada", "3", "6-8"],
    ],
    Tríceps: [
      ["Tríceps testa com barra", "4", "5-6"],
      ["Mergulho com peso", "3", "6-8"],
      ["Tríceps francês pesado", "3", "6-8"],
    ],
    Abdômen: [
      ["Prancha com peso", "4", "30-45s"],
      ["Elevação de pernas na barra", "4", "8-10"],
      ["Abdominal com peso no peito", "4", "8-10"],
      ["Rotação de tronco com peso", "3", "8-10 cada"],
    ],
    Cardio: [
      ["Caminhada leve (recuperação ativa)", "1", "10-15min"],
      ["Bicicleta leve", "1", "10min"],
    ],
    "Corpo inteiro": [
      ["Levantamento terra", "5", "4-6"],
      ["Agachamento livre", "5", "4-6"],
      ["Supino reto", "4", "4-6"],
      ["Barra fixa", "4", "Até falha"],
    ],
  },
  resistencia: {
    Peito: [
      ["Flexão de braço", "4", "20"],
      ["Supino com halteres leve", "3", "20"],
      ["Crucifixo", "3", "20"],
      ["Flexão com apoio no joelho (circuito)", "3", "Até falha"],
    ],
    Costas: [
      ["Remada com elástico", "4", "20"],
      ["Puxada frente leve", "3", "20"],
      ["Superman", "3", "20"],
      ["Remada baixa", "3", "Até falha"],
    ],
    Pernas: [
      ["Agachamento livre", "4", "20"],
      ["Afundo alternado", "3", "20 cada"],
      ["Polichinelo", "3", "30s"],
      ["Step up no banco", "3", "15 cada"],
    ],
    Ombros: [
      ["Elevação lateral", "4", "20"],
      ["Elevação frontal", "3", "20"],
      ["Desenvolvimento leve", "3", "20"],
      ["Círculos com os braços", "3", "30s"],
    ],
    Bíceps: [
      ["Rosca direta leve", "4", "20"],
      ["Rosca alternada", "3", "20"],
      ["Rosca martelo", "3", "20"],
    ],
    Tríceps: [
      ["Tríceps corda leve", "4", "20"],
      ["Mergulho no banco", "3", "Até falha"],
      ["Tríceps testa leve", "3", "20"],
    ],
    Abdômen: [
      ["Prancha", "4", "45-60s"],
      ["Mountain climber", "4", "30s"],
      ["Bicicleta no ar", "3", "30s"],
      ["Abdominal supra", "3", "25"],
    ],
    Cardio: [
      ["Corrida contínua", "1", "30min"],
      ["Bicicleta ergométrica", "1", "25min"],
      ["Pular corda", "5", "2min"],
      ["Escada / step", "4", "5min"],
    ],
    "Corpo inteiro": [
      ["Agachamento", "4", "20"],
      ["Flexão de braço", "4", "15"],
      ["Remada com elástico", "4", "20"],
      ["Prancha", "4", "45s"],
    ],
  },
  mobilidade: {
    Peito: [
      ["Alongamento peitoral na parede", "3", "30s"],
      ["Rotação de ombros com bastão", "3", "10 cada"],
      ["Abertura de peito no chão", "3", "30s"],
      ["Alongamento cruzado de braço", "2", "30s cada"],
    ],
    Costas: [
      ["Mobilidade de coluna (gato-camelo)", "3", "10 devagar"],
      ["Rotação de tronco", "3", "10 cada lado"],
      ["Alongamento de trapézio", "2", "30s cada"],
      ["Mobilidade torácica com rotação", "3", "10 cada lado"],
    ],
    Pernas: [
      ["Agachamento profundo com pausa", "3", "30s"],
      ["Alongamento de posterior de coxa", "2", "30s cada"],
      ["Alongamento de quadríceps em pé", "2", "30s cada"],
      ["Rotação de quadril", "3", "10 cada lado"],
    ],
    Ombros: [
      ["Rotação de ombros com bastão", "3", "10"],
      ["Alongamento de ombro cruzado", "2", "30s cada"],
      ["Mobilidade de manguito com elástico", "3", "12 cada"],
      ["Alongamento de tríceps atrás da cabeça", "2", "30s cada"],
    ],
    Bíceps: [
      ["Alongamento de bíceps", "2", "30s cada"],
      ["Rotação de punho", "3", "10 cada lado"],
      ["Alongamento de antebraço", "2", "30s cada"],
    ],
    Tríceps: [
      ["Alongamento de tríceps", "2", "30s cada"],
      ["Alongamento de tríceps atrás da cabeça", "2", "30s cada"],
      ["Rotação de ombros com bastão", "3", "10"],
    ],
    Abdômen: [
      ["Mobilidade lombar (gato-camelo)", "3", "10 devagar"],
      ["Rotação de tronco", "3", "10 cada lado"],
      ["Alongamento lateral do tronco", "2", "30s cada lado"],
      ["Ponte de glúteo com pausa", "3", "10"],
    ],
    Cardio: [
      ["Caminhada leve com respiração", "1", "15min"],
      ["Alongamento dinâmico geral", "3", "1min"],
      ["Círculos articulares", "3", "1min"],
      ["Yoga flow leve", "1", "15min"],
    ],
    "Corpo inteiro": [
      ["Mobilidade de quadril", "3", "30s"],
      ["Mobilidade de ombro", "3", "10"],
      ["Alongamento de cadeia posterior", "2", "30s"],
      ["Gato-camelo", "3", "10"],
    ],
  },
};

const paraItem = ([nome, series, repeticoes]: Linha): ItemExercicio => ({
  nome,
  series,
  repeticoes,
});

/** Biblioteca estática Foco × Grupo (6 × 9), em ordem de prioridade dentro de cada pool. */
export const BIBLIOTECA: Record<
  FocoPadrao,
  Record<GrupoMuscular, ItemExercicio[]>
> = Object.fromEntries(
  (Object.keys(CATALOGO) as FocoPadrao[]).map((foco) => [
    foco,
    Object.fromEntries(
      (Object.keys(CATALOGO[foco]) as GrupoMuscular[]).map((g) => [
        g,
        CATALOGO[foco][g].map(paraItem),
      ]),
    ),
  ]),
) as Record<FocoPadrao, Record<GrupoMuscular, ItemExercicio[]>>;

const EXERCICIOS_SOZINHO = 4;
const ORCAMENTO_DUPLA = 6;
const ORCAMENTO_TRIO = 7;
const PISO_POR_GRUPO = 2;

/** Quantos exercícios sortear de cada grupo (RN-04): proporcional ao peso, com orçamento e piso. */
export function alocarExercicios(grupos: GrupoMuscular[], foco: FocoTreino): number[] {
  if (grupos.length === 0) return [];
  if (grupos.length === 1) return [EXERCICIOS_SOZINHO];

  let orcamento = grupos.length === 2 ? ORCAMENTO_DUPLA : ORCAMENTO_TRIO;
  if (foco === "forca" || foco === "mobilidade") orcamento -= 1;
  orcamento = Math.max(orcamento, grupos.length * PISO_POR_GRUPO);

  const pesos = grupos.map((g) => PESOS_GRUPOS[g]);
  const somaPesos = pesos.reduce((a, b) => a + b, 0);
  const qtd = pesos.map((p) => Math.max(PISO_POR_GRUPO, Math.round((orcamento * p) / somaPesos)));

  // Grupos mais pesados primeiro; empate resolvido pela ordem informada.
  const porPeso = pesos.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p || a.i - b.i);
  let total = qtd.reduce((a, b) => a + b, 0);
  while (total > orcamento) {
    const alvo = porPeso.find(({ i }) => qtd[i]! > PISO_POR_GRUPO);
    if (!alvo) break;
    qtd[alvo.i]! -= 1;
    total--;
  }
  while (total < orcamento) {
    qtd[porPeso[0]!.i]! += 1;
    total++;
  }
  return qtd;
}

export function sugerirExercicios(grupos: GrupoMuscular[], foco: FocoPadrao): ItemExercicio[] {
  const qtd = alocarExercicios(grupos, foco);
  return grupos.flatMap((g, i) => BIBLIOTECA[foco][g].slice(0, qtd[i] ?? 0).map((e) => ({ ...e })));
}

const chave = (gs: string[]) => [...new Set(gs)].sort().join("|");

export function resolverModeloPersonalizado(
  modelos: ModeloTreino[],
  grupos: GrupoMuscular[],
): { exercicios: ItemExercicio[]; total: number; modelo: ModeloTreino } | null {
  const alvo = chave(grupos);
  const candidatos = modelos
    .filter((m) => chave(m.grupos_musculares) === alvo)
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  if (!candidatos.length) return null;
  return {
    exercicios: candidatos[0]!.exercicios.map((e) => ({ ...e })),
    total: candidatos.length,
    modelo: candidatos[0]!,
  };
}

/**
 * RN-09: descarta linhas sem nome e normaliza séries/repetições vazias com os defaults da spec.
 * Preserva as cargas já registradas (`series_feitas`), normalizadas; quem não deve guardá-las
 * (modelos) usa `semSeriesFeitas`.
 */
export function sanitizarExercicios(lista: ItemExercicio[]): ItemExercicio[] {
  return lista
    .filter((e) => e.nome && e.nome.trim() !== "")
    .map((e) => {
      const item: ItemExercicio = {
        nome: e.nome.trim(),
        series: (e.series ?? "").trim() || SERIES_PADRAO,
        repeticoes: (e.repeticoes ?? "").trim() || REPETICOES_PADRAO,
      };
      const feitas = normalizarSeries(e.series_feitas);
      if (feitas) item.series_feitas = feitas;
      return item;
    });
}
