import type { GrupoMuscular } from "./constantes";

export const PARES: [GrupoMuscular, GrupoMuscular][] = [
  ["Peito", "Tríceps"],
  ["Peito", "Ombros"],
  ["Costas", "Bíceps"],
  ["Costas", "Ombros"],
  ["Pernas", "Abdômen"],
  ["Pernas", "Cardio"],
  ["Ombros", "Abdômen"],
  ["Bíceps", "Tríceps"],
  ["Peito", "Costas"],
  ["Peito", "Bíceps"],
  ["Costas", "Tríceps"],
  ["Cardio", "Abdômen"],
  ["Corpo inteiro", "Cardio"],
];

export const TRIOS: [GrupoMuscular, GrupoMuscular, GrupoMuscular][] = [
  ["Peito", "Ombros", "Tríceps"],
  ["Costas", "Bíceps", "Abdômen"],
  ["Pernas", "Ombros", "Abdômen"],
];

export const SOZINHO = "sozinho";
const SEP = " + ";

/** Retorna rótulos de combinação: grupo parceiro, "A + B" para trios, e "sozinho". */
export function obterCombinacoesValidas(principal: GrupoMuscular): string[] {
  const res: string[] = [];
  for (const [a, b] of PARES) {
    if (a === principal) res.push(b);
    else if (b === principal) res.push(a);
  }
  for (const trio of TRIOS) {
    if (trio.includes(principal)) res.push(trio.filter((g) => g !== principal).join(SEP));
  }
  res.push(SOZINHO);
  return res;
}

export function gruposDaCombinacao(principal: GrupoMuscular, combinacao: string): GrupoMuscular[] {
  if (!combinacao || combinacao === SOZINHO) return [principal];
  return [principal, ...(combinacao.split(SEP) as GrupoMuscular[])];
}

export function combinacaoDosGrupos(grupos: GrupoMuscular[]): string {
  if (grupos.length <= 1) return SOZINHO;
  return grupos.slice(1).join(SEP);
}
