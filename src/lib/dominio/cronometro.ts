/**
 * Cronômetro do treino ao vivo. O estado guarda só carimbos de tempo (ms), então os valores
 * exibidos são sempre derivados de `agora` — sem acumular ticks, sobrevivendo a abas em segundo
 * plano e a recarregamentos da página.
 */
export interface SessaoTreino {
  /** Início do treino (ms desde a época). */
  inicio: number;
  /** Descanso já encerrado, somado (ms). */
  descansoAcumulado: number;
  /** Quando a pausa em curso começou; null se o treino está rodando. */
  pausaDesde: number | null;
  /** Quantidade de pausas feitas (inclui a em curso). */
  pausas: number;
  /** Fim do treino; null enquanto não finalizado. */
  fim: number | null;
}

export type EstadoSessao = "treinando" | "descansando" | "finalizado";

export interface Medidas {
  estado: EstadoSessao;
  /** Tempo total corrido desde o play, em segundos (inclui descansos). */
  total: number;
  /** Soma de todos os descansos, em segundos (inclui o atual). */
  descanso: number;
  /** Descanso da pausa em curso, em segundos; 0 se não está pausado. */
  descansoAtual: number;
  /** Total menos descanso, em segundos. */
  ativo: number;
}

export const iniciarSessao = (agora: number): SessaoTreino => ({
  inicio: agora,
  descansoAcumulado: 0,
  pausaDesde: null,
  pausas: 0,
  fim: null,
});

export function pausar(s: SessaoTreino, agora: number): SessaoTreino {
  if (s.fim !== null || s.pausaDesde !== null) return s;
  return { ...s, pausaDesde: agora, pausas: s.pausas + 1 };
}

export function retomar(s: SessaoTreino, agora: number): SessaoTreino {
  if (s.fim !== null || s.pausaDesde === null) return s;
  return {
    ...s,
    descansoAcumulado: s.descansoAcumulado + Math.max(agora - s.pausaDesde, 0),
    pausaDesde: null,
  };
}

/** Finaliza; uma pausa em curso é encerrada junto, para o descanso não ficar aberto. */
export function finalizar(s: SessaoTreino, agora: number): SessaoTreino {
  if (s.fim !== null) return s;
  return { ...retomar(s, agora), fim: agora };
}

export function medir(s: SessaoTreino, agora: number): Medidas {
  const referencia = s.fim ?? agora;
  const totalMs = Math.max(referencia - s.inicio, 0);
  const atualMs = s.pausaDesde !== null ? Math.max(referencia - s.pausaDesde, 0) : 0;
  const descansoMs = Math.min(s.descansoAcumulado + atualMs, totalMs);
  const seg = (ms: number) => Math.floor(ms / 1000);
  return {
    estado: s.fim !== null ? "finalizado" : s.pausaDesde !== null ? "descansando" : "treinando",
    total: seg(totalMs),
    descanso: seg(descansoMs),
    descansoAtual: seg(atualMs),
    ativo: seg(totalMs - descansoMs),
  };
}

/** "mm:ss", ou "h:mm:ss" a partir de uma hora. */
export function formatarCronometro(segundos: number): string {
  const t = Math.max(Math.floor(segundos), 0);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const dois = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${dois(m)}:${dois(s)}` : `${dois(m)}:${dois(s)}`;
}

/** Valida o que veio do armazenamento: qualquer coisa fora do formato descarta a sessão. */
export function lerSessao(bruto: unknown): SessaoTreino | null {
  if (typeof bruto !== "object" || bruto === null) return null;
  const o = bruto as Record<string, unknown>;
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const { inicio, descansoAcumulado, pausaDesde, pausas, fim } = o;
  if (!num(inicio) || !num(descansoAcumulado) || !num(pausas)) return null;
  if (pausaDesde !== null && !num(pausaDesde)) return null;
  if (fim !== null && !num(fim)) return null;
  return { inicio, descansoAcumulado, pausaDesde, pausas, fim };
}
