import {
  PESOS_GRUPOS,
  type FocoPadrao,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
} from "./constantes";

const EXERCICIOS_FORCA: Record<GrupoMuscular, string[]> = {
  Peito: ["Supino reto com barra", "Supino inclinado com halteres", "Crucifixo na máquina", "Crossover", "Flexão de braço", "Supino declinado"],
  Costas: ["Puxada frontal", "Remada curvada com barra", "Remada baixa", "Pulldown com corda", "Remada unilateral", "Barra fixa"],
  Pernas: ["Agachamento livre", "Leg press 45°", "Cadeira extensora", "Mesa flexora", "Stiff", "Panturrilha em pé"],
  Ombros: ["Desenvolvimento com halteres", "Elevação lateral", "Elevação frontal", "Crucifixo inverso", "Encolhimento", "Desenvolvimento Arnold"],
  Bíceps: ["Rosca direta com barra", "Rosca alternada", "Rosca martelo", "Rosca Scott", "Rosca concentrada"],
  Tríceps: ["Tríceps na polia", "Tríceps testa", "Tríceps francês", "Mergulho no banco", "Tríceps coice"],
  Abdômen: ["Abdominal supra", "Prancha", "Elevação de pernas", "Abdominal oblíquo", "Abdominal na polia"],
  Cardio: ["Esteira", "Bicicleta ergométrica", "Elíptico", "Remo ergômetro", "Pular corda"],
  "Corpo inteiro": ["Levantamento terra", "Thruster", "Burpee", "Kettlebell swing", "Clean com halteres", "Farmer walk"],
};

const EXERCICIOS_MOBILIDADE: Record<GrupoMuscular, string[]> = {
  Peito: ["Alongamento de peitoral na parede", "Abertura torácica deitado", "Rotação torácica em quatro apoios"],
  Costas: ["Gato-camelo", "Postura da criança", "Pendurar na barra"],
  Pernas: ["Agachamento profundo sustentado", "Alongamento de posterior", "Afundo com rotação", "Mobilidade de quadril 90/90"],
  Ombros: ["Deslocamento com bastão", "Rotação externa com elástico", "Círculos de ombro"],
  Bíceps: ["Alongamento de bíceps na parede", "Mobilidade de punho"],
  Tríceps: ["Alongamento de tríceps acima da cabeça", "Mobilidade de cotovelo"],
  Abdômen: ["Cobra", "Prancha lateral com rotação", "Dead bug"],
  Cardio: ["Polichinelo leve", "Caminhada com elevação de joelhos", "Marcha no lugar"],
  "Corpo inteiro": ["Saudação ao sol", "Inchworm", "World's greatest stretch"],
};

const ESQUEMAS: Record<FocoPadrao, { series: string; repeticoes: string; cardio: { series: string; repeticoes: string } }> = {
  geral: { series: "3", repeticoes: "10-12", cardio: { series: "1", repeticoes: "15min" } },
  emagrecimento: { series: "3", repeticoes: "15", cardio: { series: "4", repeticoes: "3min" } },
  hipertrofia: { series: "4", repeticoes: "8-12", cardio: { series: "1", repeticoes: "10min" } },
  forca: { series: "5", repeticoes: "4-6", cardio: { series: "1", repeticoes: "10min" } },
  resistencia: { series: "3", repeticoes: "20", cardio: { series: "1", repeticoes: "20min" } },
  mobilidade: { series: "2", repeticoes: "30s", cardio: { series: "2", repeticoes: "45s" } },
};

/** Biblioteca estática Foco × Grupo (6 × 9). */
export const BIBLIOTECA: Record<FocoPadrao, Record<GrupoMuscular, ItemExercicio[]>> = Object.fromEntries(
  (Object.keys(ESQUEMAS) as FocoPadrao[]).map((foco) => {
    const esq = ESQUEMAS[foco];
    const fonte = foco === "mobilidade" ? EXERCICIOS_MOBILIDADE : EXERCICIOS_FORCA;
    return [
      foco,
      Object.fromEntries(
        (Object.keys(fonte) as GrupoMuscular[]).map((g) => [
          g,
          fonte[g].map((nome) => {
            const e = g === "Cardio" && foco !== "mobilidade" ? esq.cardio : esq;
            const reps = g === "Abdômen" && nome === "Prancha" && foco !== "mobilidade" ? "45s" : e.repeticoes;
            return { nome, series: e.series, repeticoes: reps };
          }),
        ]),
      ),
    ];
  }),
) as Record<FocoPadrao, Record<GrupoMuscular, ItemExercicio[]>>;

export function alocarExercicios(grupos: GrupoMuscular[], foco: FocoTreino): number[] {
  if (grupos.length === 0) return [];
  if (grupos.length === 1) return [4];
  let orcamento = grupos.length === 2 ? 6 : 7;
  if (foco === "forca" || foco === "mobilidade") orcamento -= 1;
  const pesos: number[] = grupos.map((g) => PESOS_GRUPOS[g]);
  const soma = pesos.reduce((a, b) => a + b, 0);
  const qtd = pesos.map((p) => Math.max(2, Math.round((orcamento * p) / soma)));
  let total = qtd.reduce((a, b) => a + b, 0);
  const qtdA = qtd as number[];
  void qtdA;
  const ordem = pesos.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p || a.i - b.i);
  while (total > orcamento) {
    const alvo = [...ordem].reverse().find(({ i }) => qtd[i]! > 2) ?? null;
    const maior = ordem.find(({ i }) => qtd[i]! > 2);
    const escolhido = maior ?? alvo;
    if (!escolhido) break;
    qtd[escolhido.i]! -= 1;
    total--;
  }
  while (total < orcamento) {
    qtd[ordem[0]!.i]! += 1;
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

export function sanitizarExercicios(lista: ItemExercicio[]): ItemExercicio[] {
  return lista
    .filter((e) => e.nome && e.nome.trim() !== "")
    .map((e) => ({ nome: e.nome.trim(), series: (e.series ?? "").trim(), repeticoes: (e.repeticoes ?? "").trim() }));
}
