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

/** Apelidos populares das combinações (RN-03), independentes de qual grupo é o principal. */
const APELIDOS: Record<string, string> = {
  "Bíceps|Tríceps": "Dia de braço",
  "Costas|Peito": "Antagonista",
  "Ombros|Peito|Tríceps": "Push",
  "Abdômen|Bíceps|Costas": "Puxada Completa",
};

const chaveDe = (grupos: readonly string[]) =>
  [...grupos].sort((a, b) => a.localeCompare(b, "pt-BR")).join("|");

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

/** Troca o grupo principal preservando a combinação só quando ela continua válida (reset defensivo). */
export function combinacaoAposTrocarPrincipal(
  novoPrincipal: GrupoMuscular,
  combinacaoAtual: string,
): string {
  return obterCombinacoesValidas(novoPrincipal).includes(combinacaoAtual)
    ? combinacaoAtual
    : SOZINHO;
}

export function apelidoDaCombinacao(grupos: readonly string[]): string | null {
  return APELIDOS[chaveDe(grupos)] ?? null;
}

/** Ex.: "Peito", "Peito + Tríceps", "Peito + Ombros + Tríceps (Push)". */
export function rotuloCombinacao(grupos: readonly string[]): string {
  const base = grupos.join(SEP);
  const apelido = apelidoDaCombinacao(grupos);
  return apelido ? `${base} (${apelido})` : base;
}

/** Rótulo de uma opção do seletor de combinação, dado o grupo principal. */
export function rotuloOpcaoCombinacao(principal: GrupoMuscular, combinacao: string): string {
  return combinacao === SOZINHO
    ? "Sozinho"
    : rotuloCombinacao(gruposDaCombinacao(principal, combinacao));
}
