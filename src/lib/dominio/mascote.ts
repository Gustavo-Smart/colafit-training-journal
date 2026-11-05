import type { RegistroTreino } from "./constantes";
import { adicionarDias, inicioDaSemanaSegunda } from "./datas";

/** Formas do Capivarão, definidas pelos treinos acumulados. */
export const FORMAS_MASCOTE = [
  { nome: "Capivarinha", min: 0, max: 14 },
  { nome: "Capivara", min: 15, max: 59 },
  { nome: "Capivarão", min: 60, max: Infinity },
] as const;

export type FormaMascote = 1 | 2 | 3;
export type HumorMascote = "seco" | "firme" | "chamas";

/** Semanas seguidas (com ao menos um treino) que acendem as chamas. */
export const SEMANAS_PARA_CHAMAS = 4;

export interface EstadoMascote {
  /** Treinos acumulados até hoje (um por data). */
  total: number;
  /** Forma conquistada pelos treinos acumulados. */
  forma: FormaMascote;
  /** Forma exibida: quando está seco, volta uma forma até o próximo treino. */
  formaExibida: FormaMascote;
  nomeExibido: string;
  humor: HumorMascote;
  /** Semanas seguidas com ao menos um treino, contando a atual quando ela já tem treino. */
  semanasSeguidas: number;
  /** Dias treinados na semana atual (segunda a domingo). */
  diasNaSemana: number;
  /** Um boolean por dia da semana atual, de segunda a domingo. */
  diasTreinados: boolean[];
  /** 0 a 3: 1–2 dias = 1, 3–4 dias = 2, 5 ou mais = 3. Zero quando está seco. */
  pump: 0 | 1 | 2 | 3;
  proximaForma: { nome: string; faltam: number } | null;
  /** 0 a 100: avanço dentro da forma conquistada. */
  progresso: number;
}

const formaPorTotal = (total: number): FormaMascote =>
  total >= FORMAS_MASCOTE[2].min ? 3 : total >= FORMAS_MASCOTE[1].min ? 2 : 1;

const pumpPorDias = (dias: number): 0 | 1 | 2 | 3 =>
  dias >= 5 ? 3 : dias >= 3 ? 2 : dias >= 1 ? 1 : 0;

/**
 * Regras do Capivarão (função pura; `hoje` é uma data `YYYY-MM-DD`).
 * - Forma: treinos acumulados (datas distintas até hoje; datas futuras não contam).
 * - Sequência: semanas de segunda a domingo com ao menos um treino. A semana atual
 *   ainda em aberto não quebra a sequência.
 * - Seco: houve treino alguma vez, mas nem a semana atual nem a anterior têm treino.
 * - Pump: dias treinados na semana atual.
 */
export function calcularMascote(
  registros: Pick<RegistroTreino, "data">[],
  hoje: string,
): EstadoMascote {
  const datas = new Set(registros.map((r) => r.data).filter((d) => d <= hoje));
  const total = datas.size;

  const semanaAtual = inicioDaSemanaSegunda(hoje);
  const semanasComTreino = new Set([...datas].map(inicioDaSemanaSegunda));

  const diasTreinados = Array.from({ length: 7 }, (_, i) =>
    datas.has(adicionarDias(semanaAtual, i)),
  );
  const diasNaSemana = diasTreinados.filter(Boolean).length;

  let semanasSeguidas = diasNaSemana > 0 ? 1 : 0;
  for (let s = adicionarDias(semanaAtual, -7); semanasComTreino.has(s); s = adicionarDias(s, -7)) {
    semanasSeguidas++;
  }

  const seco = total > 0 && semanasSeguidas === 0;
  const forma = formaPorTotal(total);
  const formaExibida = (seco ? Math.max(1, forma - 1) : forma) as FormaMascote;
  const atual = FORMAS_MASCOTE.at(forma - 1)!;
  const proxima = FORMAS_MASCOTE.at(forma);

  return {
    total,
    forma,
    formaExibida,
    nomeExibido: FORMAS_MASCOTE.at(formaExibida - 1)!.nome,
    humor: seco ? "seco" : semanasSeguidas >= SEMANAS_PARA_CHAMAS ? "chamas" : "firme",
    semanasSeguidas,
    diasNaSemana,
    diasTreinados,
    pump: seco ? 0 : pumpPorDias(diasNaSemana),
    proximaForma: proxima ? { nome: proxima.nome, faltam: proxima.min - total } : null,
    progresso: proxima ? Math.round(((total - atual.min) / (proxima.min - atual.min)) * 100) : 100,
  };
}
