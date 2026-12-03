import type { GrupoMuscular } from "@/lib/dominio/constantes";
import type { Montagem } from "./montagem";

/** Regiões do manequim que podem ser realçadas como músculo trabalhado. */
export const ZONAS_MUSCULARES = [
  "peitoral",
  "dorsal",
  "trapezio",
  "ombros",
  "biceps",
  "triceps",
  "antebracos",
  "abdomen",
  "lombar",
  "gluteos",
  "quadriceps",
  "posteriores",
  "panturrilhas",
] as const;

export type ZonaMuscular = (typeof ZONAS_MUSCULARES)[number];

export const ROTULOS_ZONAS: Record<ZonaMuscular, string> = {
  peitoral: "Peitoral",
  dorsal: "Dorsais",
  trapezio: "Trapézio",
  ombros: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  antebracos: "Antebraços",
  abdomen: "Abdômen",
  lombar: "Lombar",
  gluteos: "Glúteos",
  quadriceps: "Quadríceps",
  posteriores: "Posteriores de coxa",
  panturrilhas: "Panturrilhas",
};

/**
 * Ângulos de um lado do corpo, em graus.
 * - ombroFlex: 0 = braço pendente, 90 = para a frente, 180 = acima da cabeça.
 * - ombroAbd: 0 = junto ao corpo, 90 = aberto para o lado.
 * - ombroHor: com o braço aberto, > 0 leva o braço para a frente (adução horizontal).
 * - cotovelo / joelho: flexão, 0 = estendido.
 * - quadrilFlex: 0 = coxa pendente, > 0 = coxa para a frente.
 * - tornozelo: > 0 = ponta do pé para baixo (flexão plantar).
 */
export interface LadoPose {
  ombroFlex: number;
  ombroAbd: number;
  ombroHor: number;
  cotovelo: number;
  quadrilFlex: number;
  quadrilAbd: number;
  joelho: number;
  tornozelo: number;
}

/**
 * Pose do manequim (em pé, de frente para +z). `e` é o lado +x e `d` o lado −x.
 * - raizPitch: 0 = em pé, +90 = deitado de bruços, −90 = deitado de costas.
 * - tronco: > 0 inclina o tronco para a frente; troncoRot gira; troncoLat inclina de lado.
 * - raizY/raizZ: posição do quadril (usados quando a âncora é "livre").
 */
export interface Pose {
  raizY: number;
  raizZ: number;
  raizPitch: number;
  tronco: number;
  troncoRot: number;
  troncoLat: number;
  pescoco: number;
  /** Elevação extra em metros após apoiar no chão (saltos); ignorado nas âncoras livres. */
  salto: number;
  e: LadoPose;
  d: LadoPose;
}

export type PoseParcial = Partial<Omit<Pose, "e" | "d">> & {
  /** Aplicado aos dois lados. */
  ambos?: Partial<LadoPose>;
  e?: Partial<LadoPose>;
  d?: Partial<LadoPose>;
};

export type Adereco =
  | "barra"
  | "halteres"
  | "halter"
  | "polia-alta"
  | "polia-baixa"
  | "barra-fixa"
  | "banco"
  | "banco-sentado"
  | "step"
  | "banco-ventral"
  | "banco-baixo"
  | "paralelas"
  | "bastao"
  | "elastico";

export type Vista = "lateral" | "frontal" | "diagonal";

export interface Motion {
  id: string;
  rotulo: string;
  grupo: GrupoMuscular;
  primarios: readonly ZonaMuscular[];
  secundarios: readonly ZonaMuscular[];
  aderecos: readonly Adereco[];
  /** Duração de uma repetição completa (ida e volta), em segundos. */
  duracao: number;
  /** "chao" apoia o ponto mais baixo do corpo no chão; "livre" usa raizY/raizZ da pose. */
  ancora: "chao" | "livre";
  /** "plano" mantém os pés apoiados no chão; "livre" usa só o ângulo do tornozelo. */
  pes: "plano" | "livre";
  vista: Vista;
  /** Enquadra uma cena mais alta (barras, polias, saltos, braços acima da cabeça). */
  alto?: boolean;
  /** Pegada neutra nos halteres (cabo na direção frente-trás, palmas voltadas uma para a outra). */
  neutra?: boolean;
  /** Equipamentos fixos no mundo e contatos que guiam o corpo (movimentos por contatos). */
  montagem?: Montagem;
  /** Pose para o instante `fase` (0 a 1) de uma repetição; fase 0 e 1 coincidem. */
  amostrar: (fase: number) => Pose;
  dica: string;
}
