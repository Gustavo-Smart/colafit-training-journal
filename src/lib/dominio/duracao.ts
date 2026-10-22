import {
  DESCANSO_ENTRE_EXERCICIOS_SEGUNDOS,
  INTERVALOS_DESCANSO_SEGUNDOS,
  type FocoTreino,
  type ItemExercicio,
} from "./constantes";

const CADENCIA = 3.5;

export function parsearTempoRepeticoes(texto: string): number {
  const t = (texto ?? "").trim().toLowerCase();
  if (!t) return 35;
  if (t.includes("falha")) return 42;
  let m = t.match(/^(\d+(?:[.,]\d+)?)\s*min/);
  if (m) return parseFloat(m[1]!.replace(",", ".")) * 60;
  m = t.match(/^(\d+(?:[.,]\d+)?)\s*s/);
  if (m) return parseFloat(m[1]!.replace(",", "."));
  m = t.match(/^(\d+)\s*-\s*(\d+)/);
  if (m) return ((parseInt(m[1]!, 10) + parseInt(m[2]!, 10)) / 2) * CADENCIA;
  m = t.match(/^(\d+)/);
  if (m) return parseInt(m[1]!, 10) * CADENCIA;
  return 35;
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
