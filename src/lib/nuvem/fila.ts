/**
 * Fila de pendências para a nuvem (puro, sem I/O).
 *
 * O app grava primeiro no aparelho e depois envia ao banco. Em vez de cada ação avisar o que
 * mudou, comparamos o estado antes e depois de cada gravação: o que mudou vira uma pendência
 * `salvar` ou `apagar`. A fila é guardada no aparelho, então nada se perde se a internet cair.
 */
import type { Estado } from "../acoes";

export type TipoItem = "registro" | "modelo" | "ciclo";

export interface Pendencia {
  tipo: TipoItem;
  /** registro: a data (AAAA-MM-DD); modelo: o id; ciclo: o dia da semana (0 a 6). */
  chave: string;
  op: "salvar" | "apagar";
}

/** Linhas que mudaram entre dois estados. Apagar vem antes de salvar (troca de data = apagar + salvar). */
export function diferencas(antes: Estado, depois: Estado): Pendencia[] {
  const apagar: Pendencia[] = [];
  const salvar: Pendencia[] = [];

  const registrosAntes = new Map(antes.registros_treino.map((r) => [r.data, r]));
  const registrosDepois = new Map(depois.registros_treino.map((r) => [r.data, r]));
  for (const [data, r] of registrosDepois) {
    // Linhas que não mudaram mantêm a mesma referência: comparar por referência é barato.
    if (registrosAntes.get(data) !== r)
      salvar.push({ tipo: "registro", chave: data, op: "salvar" });
  }
  for (const data of registrosAntes.keys()) {
    if (!registrosDepois.has(data)) apagar.push({ tipo: "registro", chave: data, op: "apagar" });
  }

  const modelosAntes = new Map(antes.modelos_treino.map((m) => [m.id, m]));
  const modelosDepois = new Map(depois.modelos_treino.map((m) => [m.id, m]));
  for (const [id, m] of modelosDepois) {
    if (modelosAntes.get(id) !== m) salvar.push({ tipo: "modelo", chave: id, op: "salvar" });
  }
  for (const id of modelosAntes.keys()) {
    if (!modelosDepois.has(id)) apagar.push({ tipo: "modelo", chave: id, op: "apagar" });
  }

  // O ciclo são só 7 linhas e um backup recria todas: compara o conteúdo.
  const cicloAntes = new Map(
    antes.ciclo_semanal_dias.map((d) => [d.dia_semana, JSON.stringify(d)]),
  );
  for (const d of depois.ciclo_semanal_dias) {
    if (cicloAntes.get(d.dia_semana) !== JSON.stringify(d)) {
      salvar.push({ tipo: "ciclo", chave: String(d.dia_semana), op: "salvar" });
    }
  }

  return [...apagar, ...salvar];
}

/** Junta pendências novas à fila: para a mesma linha, vale a última operação. */
export function juntarFila(fila: Pendencia[], novas: Pendencia[]): Pendencia[] {
  const porLinha = new Map<string, Pendencia>();
  for (const p of [...fila, ...novas]) {
    const id = `${p.tipo}:${p.chave}`;
    porLinha.delete(id); // reinsere no fim: a ordem das operações é preservada
    porLinha.set(id, p);
  }
  return [...porLinha.values()];
}

const TIPOS: readonly TipoItem[] = ["registro", "modelo", "ciclo"];

/** Lê a fila guardada; qualquer coisa fora do formato é ignorada (o armazenamento é entrada não confiável). */
export function lerFila(bruto: string | null): Pendencia[] {
  if (!bruto) return [];
  try {
    const dados: unknown = JSON.parse(bruto);
    if (!Array.isArray(dados)) return [];
    return dados.filter(
      (p): p is Pendencia =>
        typeof p === "object" &&
        p !== null &&
        TIPOS.includes((p as Pendencia).tipo) &&
        typeof (p as Pendencia).chave === "string" &&
        ((p as Pendencia).op === "salvar" || (p as Pendencia).op === "apagar"),
    );
  } catch {
    return [];
  }
}
