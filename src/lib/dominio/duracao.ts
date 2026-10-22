import {
  DESCANSO_ENTRE_EXERCICIOS_SEGUNDOS,
  INTERVALOS_DESCANSO_SEGUNDOS,
  type FocoTreino,
  type ItemExercicio,
} from "./constantes";

const CADENCIA = 3.5;
const SEGUNDOS_PADRAO_SERIE = 35;
const SEGUNDOS_ATE_FALHA = 42;

const NUM = "\\d+(?:[.,]\\d+)?";
/** "30s", "2min", e também faixas com unidade: "30-45s", "15-20min". */
const COM_UNIDADE = new RegExp(
  `^(${NUM})(?:\\s*-\\s*(${NUM}))?\\s*(min(?:utos?)?|seg(?:undos?)?|s)\\b`,
);
const FAIXA = /^(\d+)\s*-\s*(\d+)/;
const SIMPLES = /^(\d+)/;

const paraNumero = (valor: string) => parseFloat(valor.replace(",", "."));

/** Tempo estimado de execução de UMA série, em segundos, a partir do texto de repetições (RN-06). */
export function parsearTempoRepeticoes(texto: string): number {
  const t = (texto ?? "").trim().toLowerCase();
  if (!t) return SEGUNDOS_PADRAO_SERIE;
  if (t.includes("falha")) return SEGUNDOS_ATE_FALHA;

  const unidade = t.match(COM_UNIDADE);
  if (unidade) {
    const inicio = paraNumero(unidade[1]!);
    const valor = unidade[2] ? (inicio + paraNumero(unidade[2])) / 2 : inicio;
    return unidade[3]!.startsWith("m") ? valor * 60 : valor;
  }

  const faixa = t.match(FAIXA);
  if (faixa) return ((parseInt(faixa[1]!, 10) + parseInt(faixa[2]!, 10)) / 2) * CADENCIA;

  const simples = t.match(SIMPLES);
  if (simples) return parseInt(simples[1]!, 10) * CADENCIA;

  return SEGUNDOS_PADRAO_SERIE;
}

export function estimarDuracaoMinutos(exercicios: ItemExercicio[], foco: FocoTreino): number {
  const validos = exercicios.filter((ex) => ex.nome && ex.nome.trim() !== "");
  if (!validos.length) return 0;
  const descansoFoco = INTERVALOS_DESCANSO_SEGUNDOS[foco] ?? 60;
  let total = 0;
  validos.forEach((ex, i) => {
    const series = parseInt(ex.series, 10) || 3;
    total += series * parsearTempoRepeticoes(ex.repeticoes);
    if (series > 1) total += (series - 1) * descansoFoco;
    if (i < validos.length - 1) total += DESCANSO_ENTRE_EXERCICIOS_SEGUNDOS;
  });
  return Math.max(5, Math.round(total / 60 / 5) * 5);
}

export function formatarDuracao(minutos: number): string {
  if (minutos <= 0) return "—";
  if (minutos < 60) return `~${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `~${h}h ${m}min` : `~${h}h`;
}
