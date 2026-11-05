const pad = (n: number) => String(n).padStart(2, "0");

export function montarData(ano: number, mes: number, dia: number): string {
  return `${ano}-${pad(mes)}-${pad(dia)}`;
}

export function obterDataHojeLocal(agora: Date = new Date()): string {
  return montarData(agora.getFullYear(), agora.getMonth() + 1, agora.getDate());
}

export function validarDataIso(s: string): boolean {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a = 0, m = 0, d = 0] = s.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= diasNoMes(a, m);
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(ano, mes, 0).getDate();
}

export function formatarDataPtBr(s: string): string {
  const [a, m, d] = s.split("-");
  return `${d}/${m}/${a}`;
}

export function obterDiaSemanaIndice(s: string): number {
  const [a = 0, m = 1, d = 1] = s.split("-").map(Number);
  return new Date(a, m - 1, d).getDay();
}

export function adicionarDias(s: string, dias: number): string {
  const [a = 0, m = 1, d = 1] = s.split("-").map(Number);
  const dt = new Date(a, m - 1, d + dias, 12);
  return montarData(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

/** Domingo da semana que contém a data (a grade do calendário começa no domingo). */
export function inicioDaSemana(s: string): string {
  return adicionarDias(s, -obterDiaSemanaIndice(s));
}

/** Segunda-feira da semana que contém a data (a semana do mascote vai de segunda a domingo). */
export function inicioDaSemanaSegunda(s: string): string {
  return adicionarDias(s, -((obterDiaSemanaIndice(s) + 6) % 7));
}

export const NOMES_MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** "2026-10-22" → "22 de outubro de 2026" */
export function formatarDataExtenso(s: string): string {
  const [a = "", m = "1", d = "1"] = s.split("-");
  return `${Number(d)} de ${NOMES_MESES[Number(m) - 1]?.toLowerCase() ?? ""} de ${a}`;
}
