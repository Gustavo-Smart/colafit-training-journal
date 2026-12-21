import {
  MAX_SERIES_REGISTRADAS,
  type ItemExercicio,
  type RegistroTreino,
  type SerieFeita,
} from "./constantes";
import { normalizarNome } from "@/lib/motions/resolver";

export { MAX_SERIES_REGISTRADAS };

/**
 * Cargas por série (kg × repetições feitas). Funções puras, sem I/O: a persistência fica em
 * `acoes.ts` e a tela em `RegistroCargas.tsx`.
 */

export const MAX_CARGA_KG = 1000;
export const MAX_REPETICOES = 999;

/** Número decimal digitado pelo usuário: aceita "12,5" e "12.5"; vazio, negativo ou lixo → null. */
export function lerCarga(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  return normalizarCarga(Number(limpo));
}

/** Inteiro digitado pelo usuário (só dígitos); vazio ou inválido → null. */
export function lerRepeticoes(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d+$/.test(limpo)) return null;
  return normalizarRepeticoes(Number(limpo));
}

function normalizarCarga(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX_CARGA_KG) return null;
  return Math.round(v * 100) / 100;
}

function normalizarRepeticoes(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX_REPETICOES) return null;
  return Math.trunc(v);
}

/** Entrada não confiável (storage, formulário) → série válida; campos inválidos viram `null`. */
export function normalizarSerie(s: Partial<SerieFeita> | null | undefined): SerieFeita {
  return { carga: normalizarCarga(s?.carga), repeticoes: normalizarRepeticoes(s?.repeticoes) };
}

export const serieVazia = (s: SerieFeita) => s.carga === null && s.repeticoes === null;

/**
 * Normaliza a lista mantendo as posições (a série 2 continua sendo a 2ª mesmo que a 1ª esteja em
 * branco), limita o tamanho e descarta as vazias do fim. Sem nada informado → `undefined`.
 */
export function normalizarSeries(
  lista: readonly (Partial<SerieFeita> | null | undefined)[] | undefined,
): SerieFeita[] | undefined {
  if (!Array.isArray(lista)) return undefined;
  const series = lista.slice(0, MAX_SERIES_REGISTRADAS).map(normalizarSerie);
  while (series.length && serieVazia(series[series.length - 1]!)) series.pop();
  return series.length ? series : undefined;
}

/** O mesmo exercício sem as cargas (usado ao copiar um treino ou guardar um modelo). */
export function semSeriesFeitas(e: ItemExercicio): ItemExercicio {
  return { nome: e.nome, series: e.series, repeticoes: e.repeticoes };
}

const numeroPtBr = (n: number) => String(n).replace(".", ",");

export const formatarCarga = (kg: number) => `${numeroPtBr(kg)} kg`;

/** "40 kg × 10", "40 kg" (sem repetições), "× 10" (sem carga) ou "" (série vazia). */
export function resumoSerie(s: SerieFeita): string {
  const carga = s.carga === null ? "" : formatarCarga(s.carga);
  const reps = s.repeticoes === null ? "" : `× ${s.repeticoes}`;
  return [carga, reps].filter(Boolean).join(" ");
}

/** "40 kg × 10 · 40 kg × 8": só as séries com algo informado, na ordem. */
export function resumoSeries(series: readonly SerieFeita[] | undefined): string {
  return (series ?? []).map(resumoSerie).filter(Boolean).join(" · ");
}

/** Volume total em kg (carga × repetições), só das séries com os dois valores. */
export function volumeKg(series: readonly SerieFeita[] | undefined): number {
  const total = (series ?? []).reduce(
    (soma, s) => (s.carga !== null && s.repeticoes !== null ? soma + s.carga * s.repeticoes : soma),
    0,
  );
  return Math.round(total * 100) / 100;
}

export function maiorCarga(series: readonly SerieFeita[] | undefined): number | null {
  const cargas = (series ?? []).flatMap((s) => (s.carga === null ? [] : [s.carga]));
  return cargas.length ? Math.max(...cargas) : null;
}

export interface UltimoRegistro {
  /** Data (YYYY-MM-DD) do treino em que essas cargas foram registradas. */
  data: string;
  series: SerieFeita[];
}

/**
 * Cargas da última vez que o exercício foi registrado antes de `antesDe` (exclusivo: o treino do
 * próprio dia nunca vira "última vez"). O nome é comparado sem acentos nem maiúsculas.
 */
export function ultimasSeries(
  registros: readonly RegistroTreino[],
  nome: string,
  antesDe: string,
): UltimoRegistro | null {
  const alvo = normalizarNome(nome);
  if (!alvo) return null;
  const anteriores = registros
    .filter((r) => r.data < antesDe)
    .sort((a, b) => b.data.localeCompare(a.data));
  for (const r of anteriores) {
    const item = r.exercicios.find(
      (e) => normalizarNome(e.nome) === alvo && e.series_feitas && e.series_feitas.length > 0,
    );
    if (item?.series_feitas) return { data: r.data, series: item.series_feitas };
  }
  return null;
}
