export const GRUPOS_MUSCULARES = [
  "Peito",
  "Costas",
  "Pernas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Abdômen",
  "Cardio",
  "Corpo inteiro",
] as const;

export type GrupoMuscular = (typeof GRUPOS_MUSCULARES)[number];

export const CORES_GRUPOS: Record<GrupoMuscular, string> = {
  Peito: "#3B82F6",
  Costas: "#10B981",
  Pernas: "#F59E0B",
  Ombros: "#8B5CF6",
  Bíceps: "#EC4899",
  Tríceps: "#06B6D4",
  Abdômen: "#84CC16",
  Cardio: "#EF4444",
  "Corpo inteiro": "#6366F1",
};

export const FOCOS = [
  "geral",
  "emagrecimento",
  "hipertrofia",
  "forca",
  "resistencia",
  "mobilidade",
  "personalizado",
] as const;

export type FocoTreino = (typeof FOCOS)[number];
export type FocoPadrao = Exclude<FocoTreino, "personalizado">;

export const ROTULOS_FOCO: Record<FocoTreino, string> = {
  geral: "Geral / Manutenção",
  emagrecimento: "Emagrecimento",
  hipertrofia: "Hipertrofia",
  forca: "Força",
  resistencia: "Resistência / Condicionamento",
  mobilidade: "Mobilidade e Flexibilidade",
  personalizado: "Personalizado",
};

export const DESCRICOES_FOCO: Record<FocoTreino, string> = {
  geral: "Treino equilibrado voltado à saúde e sustentação.",
  emagrecimento: "Sessões densas com intervalo curto para elevação metabólica.",
  hipertrofia: "Foco clássico em hipertrofia miofibrilar e sarcoplasmática.",
  forca: "Recuperação neuromuscular completa para altas cargas.",
  resistencia: "Treino contínuo e circuitos com fadiga acumulada.",
  mobilidade: "Intervalos dinâmicos para transição entre posturas e amplitudes.",
  personalizado: "Foco livre alimentado por modelos criados pelo usuário.",
};

export const INTERVALOS_DESCANSO_SEGUNDOS: Record<FocoTreino, number> = {
  geral: 60,
  emagrecimento: 30,
  hipertrofia: 75,
  forca: 120,
  resistencia: 30,
  mobilidade: 20,
  personalizado: 60,
};

export const DESCANSO_ENTRE_EXERCICIOS_SEGUNDOS = 90;

export const PESOS_GRUPOS: Record<GrupoMuscular, number> = {
  Peito: 3,
  Costas: 3,
  Pernas: 3,
  "Corpo inteiro": 3,
  Ombros: 2,
  Cardio: 2,
  Bíceps: 1,
  Tríceps: 1,
  Abdômen: 1,
};

export const OBSERVACAO_CICLO = "Gerado automaticamente pelo ciclo de treino.";

export const DIAS_SEMANA_ROTULOS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
/** Ordem de exibição: Seg a Dom */
export const ORDEM_EXIBICAO_SEMANA = [1, 2, 3, 4, 5, 6, 0];

/** Uma série realmente executada: carga em kg e repetições feitas (`null` = não informado). */
export interface SerieFeita {
  carga: number | null;
  repeticoes: number | null;
}

export interface ItemExercicio {
  nome: string;
  series: string;
  repeticoes: string;
  /**
   * O que foi feito em cada série, na ordem. Só existe em treinos registrados (nunca em modelos,
   * treinos prontos ou no ciclo) e é opcional: registros antigos continuam válidos sem ele.
   */
  series_feitas?: SerieFeita[] | undefined;
}

export const criarLinhaVazia = (): ItemExercicio => ({ nome: "", series: "", repeticoes: "" });

/** Defaults aplicados na persistência quando séries/repetições ficam em branco (solution.md §4.2). */
export const SERIES_PADRAO = "3";
export const REPETICOES_PADRAO = "10";
export const MAX_SERIES_REGISTRADAS = 30;

export interface RegistroTreino {
  id: string;
  data: string;
  grupos_musculares: GrupoMuscular[];
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
  criado_em: string;
  atualizado_em: string;
}

export interface ModeloTreino {
  id: string;
  nome: string;
  grupos_musculares: GrupoMuscular[];
  exercicios: ItemExercicio[];
  criado_em: string;
}

export interface DiaCiclo {
  dia_semana: number;
  tipo: "treino" | "descanso";
  grupos_musculares: GrupoMuscular[];
  foco: FocoTreino;
  /** Modelo salvo usado neste dia; quando existe, tem prioridade sobre foco e grupos. */
  modelo_id?: string | undefined;
}

export type Resultado = { ok: boolean; erro?: string };
export type ResultadoCiclo = {
  ok: boolean;
  criados: number;
  jaExistentes: number;
  semModelo: number;
  erro?: string;
};
