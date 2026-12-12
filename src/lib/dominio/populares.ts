import type { GrupoMuscular, ItemExercicio } from "./constantes";

/**
 * Treinos prontos, baseados nas divisões clássicas de musculação (Push/Pull/Legs, antagonista,
 * dia de braço, corpo inteiro). São pontos de partida: o usuário aplica no editor, ajusta e salva
 * ou guarda uma cópia nos seus modelos. Funções e dados puros, sem I/O.
 *
 * Só usam exercícios do catálogo curado (`BIBLIOTECA`), para que todos tenham o movimento 3D;
 * `populares.test.ts` garante isso, e que o grupo principal + combinação sejam válidos.
 */

export type NivelTreino = "iniciante" | "intermediario" | "avancado";

export interface TreinoPopular {
  id: string;
  nome: string;
  /** Uma frase: o que é e para quem serve. */
  descricao: string;
  nivel: NivelTreino;
  /** O primeiro é o grupo principal; precisa formar uma combinação válida (ver `combinacoes.ts`). */
  grupos: GrupoMuscular[];
  exercicios: ItemExercicio[];
}

export const ROTULO_NIVEL: Record<NivelTreino, string> = {
  iniciante: "Iniciante",
  intermediario: "Intermediário",
  avancado: "Avançado",
};

/** [nome, séries, repetições] */
type Linha = [string, string, string];
const itens = (linhas: Linha[]): ItemExercicio[] =>
  linhas.map(([nome, series, repeticoes]) => ({ nome, series, repeticoes }));

export const TREINOS_POPULARES: readonly TreinoPopular[] = [
  {
    id: "corpo-inteiro-iniciante",
    nome: "Corpo inteiro para começar",
    descricao: "Um movimento por região do corpo e cardio leve. Bom para 2 a 3 dias por semana.",
    nivel: "iniciante",
    grupos: ["Corpo inteiro", "Cardio"],
    exercicios: itens([
      ["Agachamento", "3", "12"],
      ["Flexão de braço", "3", "12"],
      ["Remada curvada", "3", "12"],
      ["Prancha", "3", "30s"],
      ["Esteira / caminhada rápida", "1", "20min"],
    ]),
  },
  {
    id: "push",
    nome: "Push (empurrar)",
    descricao: "Peito, ombros e tríceps no mesmo dia. Primeiro dia da divisão Push/Pull/Legs.",
    nivel: "intermediario",
    grupos: ["Peito", "Ombros", "Tríceps"],
    exercicios: itens([
      ["Supino reto", "4", "8-12"],
      ["Supino inclinado com halteres", "4", "8-12"],
      ["Crossover", "3", "12-15"],
      ["Desenvolvimento com halteres", "4", "8-12"],
      ["Elevação lateral", "4", "12-15"],
      ["Tríceps corda", "4", "10-12"],
      ["Tríceps testa", "3", "10-12"],
    ]),
  },
  {
    id: "pull",
    nome: "Pull (puxar)",
    descricao: "Costas, bíceps e abdômen. Segundo dia da divisão Push/Pull/Legs.",
    nivel: "intermediario",
    grupos: ["Costas", "Bíceps", "Abdômen"],
    exercicios: itens([
      ["Puxada frente", "4", "8-12"],
      ["Remada curvada com barra", "4", "8-12"],
      ["Remada cavalinho", "3", "10-12"],
      ["Rosca direta com barra", "4", "8-12"],
      ["Rosca martelo", "3", "10-12"],
      ["Abdominal na polia", "4", "12-15"],
    ]),
  },
  {
    id: "pernas",
    nome: "Pernas completo",
    descricao: "Quadríceps, posteriores e panturrilha, com abdômen no final. Terceiro dia do PPL.",
    nivel: "intermediario",
    grupos: ["Pernas", "Abdômen"],
    exercicios: itens([
      ["Agachamento livre", "4", "8-12"],
      ["Leg press", "4", "10-12"],
      ["Cadeira extensora", "3", "12-15"],
      ["Stiff", "3", "10-12"],
      ["Cadeira flexora", "3", "12-15"],
      ["Panturrilha em pé", "4", "12-15"],
      ["Prancha com peso", "3", "30-45s"],
    ]),
  },
  {
    id: "antagonista",
    nome: "Peito e costas (antagonista)",
    descricao: "Alterna empurrar e puxar, o que rende bem em pouco tempo de treino.",
    nivel: "intermediario",
    grupos: ["Peito", "Costas"],
    exercicios: itens([
      ["Supino reto", "4", "8-12"],
      ["Puxada frente", "4", "8-12"],
      ["Supino inclinado com halteres", "3", "8-12"],
      ["Remada curvada com barra", "4", "8-12"],
      ["Crucifixo na polia", "3", "10-12"],
      ["Remada cavalinho", "3", "10-12"],
    ]),
  },
  {
    id: "dia-de-braco",
    nome: "Dia de braço",
    descricao: "Bíceps e tríceps em séries alternadas, para fechar a semana.",
    nivel: "avancado",
    grupos: ["Bíceps", "Tríceps"],
    exercicios: itens([
      ["Rosca direta com barra", "4", "8-12"],
      ["Tríceps corda", "4", "10-12"],
      ["Rosca scott", "3", "10-12"],
      ["Tríceps testa", "3", "10-12"],
      ["Rosca martelo", "3", "10-12"],
      ["Tríceps francês", "3", "10-12"],
    ]),
  },
];

/** Cópia profunda para o editor: o usuário altera as linhas sem mexer no treino pronto. */
export const exerciciosDoPopular = (t: TreinoPopular): ItemExercicio[] =>
  t.exercicios.map((e) => ({ ...e }));
