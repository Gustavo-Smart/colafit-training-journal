import type { GrupoMuscular } from "@/lib/dominio/constantes";
import { normalizarNome } from "@/lib/motions/resolver";

/**
 * Catálogo de exercícios do wger (https://wger.de) reduzido ao que o ColaFit usa.
 * Funções puras: sem rede, sem relógio, sem armazenamento (isso fica em `cliente.ts`).
 */

/** Tradução em português devolvida por `/exercise-translation/` (só o que importa). */
export interface TraducaoWger {
  name: string;
  /** id do exercício-base, o mesmo de `ExercicioBaseWger.id`. */
  exercise: number;
  license_author?: string | null;
}

/** Exercício-base devolvido por `/exercise/` (categoria e músculos por id). */
export interface ExercicioBaseWger {
  id: number;
  category: number;
  muscles: number[];
}

export interface ExercicioWger {
  id: number;
  nome: string;
  grupo: GrupoMuscular;
  /** Autor do exercício no wger. Obrigatório mostrar (licença CC-BY-SA). */
  autor: string;
}

/** Ids fixos das categorias do wger (`/exercisecategory/`). */
const CATEGORIA = {
  Arms: 8,
  Legs: 9,
  Abs: 10,
  Chest: 11,
  Back: 12,
  Shoulders: 13,
  Calves: 14,
  Cardio: 15,
} as const;

/** Ids dos músculos usados para separar "Arms" em bíceps e tríceps (`/muscle/`). */
const MUSCULO_TRICEPS = 5;

/**
 * Converte a categoria do wger num dos 9 grupos do ColaFit. "Arms" cobre bíceps e tríceps, então
 * olha os músculos: triceps brachii → Tríceps; qualquer outro → Bíceps. Retorna `null` para
 * categorias desconhecidas (o exercício é descartado em vez de cair no grupo errado).
 */
export function grupoDaCategoria(categoria: number, musculos: number[]): GrupoMuscular | null {
  switch (categoria) {
    case CATEGORIA.Arms:
      return musculos.includes(MUSCULO_TRICEPS) ? "Tríceps" : "Bíceps";
    case CATEGORIA.Legs:
    case CATEGORIA.Calves:
      return "Pernas";
    case CATEGORIA.Abs:
      return "Abdômen";
    case CATEGORIA.Chest:
      return "Peito";
    case CATEGORIA.Back:
      return "Costas";
    case CATEGORIA.Shoulders:
      return "Ombros";
    case CATEGORIA.Cardio:
      return "Cardio";
    default:
      return null;
  }
}

/**
 * Junta tradução (nome em pt) e exercício-base (categoria/músculos). Descarta nomes vazios,
 * exercícios sem base ou com categoria desconhecida, e nomes repetidos (mantém o primeiro).
 * Ordena por nome, ignorando acentos.
 */
export function montarCatalogo(
  traducoes: readonly TraducaoWger[],
  bases: readonly ExercicioBaseWger[],
): ExercicioWger[] {
  const basePorId = new Map(bases.map((b) => [b.id, b]));
  const vistos = new Set<string>();
  const saida: ExercicioWger[] = [];

  for (const t of traducoes) {
    const nome = t.name.trim();
    const base = basePorId.get(t.exercise);
    if (!nome || !base) continue;
    const grupo = grupoDaCategoria(base.category, base.muscles);
    if (!grupo) continue;
    const chave = normalizarNome(nome);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push({ id: base.id, nome, grupo, autor: t.license_author?.trim() || "wger.de" });
  }

  return saida.sort((a, b) => normalizarNome(a.nome).localeCompare(normalizarNome(b.nome)));
}

/**
 * Busca por nome sem acentos e sem diferenciar maiúsculas; todas as palavras digitadas precisam
 * aparecer ("rosca mart" acha "Rosca martelo"). Nomes que *começam* com o termo vêm primeiro.
 * Com termo vazio devolve os primeiros `limite` exercícios (do grupo, se houver filtro).
 */
export function buscarNoCatalogo(
  catalogo: readonly ExercicioWger[],
  termo: string,
  opcoes: { grupo?: GrupoMuscular | null; limite?: number } = {},
): ExercicioWger[] {
  const { grupo = null, limite = 20 } = opcoes;
  const palavras = normalizarNome(termo).split(" ").filter(Boolean);
  const pool = grupo ? catalogo.filter((e) => e.grupo === grupo) : catalogo;
  if (palavras.length === 0) return pool.slice(0, limite);

  const acertos: { e: ExercicioWger; comeca: boolean }[] = [];
  for (const e of pool) {
    const nome = normalizarNome(e.nome);
    if (palavras.every((p) => nome.includes(p))) {
      acertos.push({ e, comeca: nome.startsWith(palavras[0]) });
    }
  }
  // sort estável: dentro de cada bloco mantém a ordem alfabética do catálogo
  acertos.sort((a, b) => Number(b.comeca) - Number(a.comeca));
  return acertos.slice(0, limite).map((a) => a.e);
}
