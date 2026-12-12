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
  /** HTML do "como fazer"; vira texto puro em `htmlParaPassos` (nunca é renderizado como HTML). */
  description?: string | null;
}

/** Exercício-base devolvido por `/exercise/` (categoria, músculos e equipamento por id). */
export interface ExercicioBaseWger {
  id: number;
  category: number;
  muscles: number[];
  muscles_secondary?: number[];
  equipment?: number[];
}

/** Imagem devolvida por `/exerciseimage/` (só o que importa). */
export interface ImagemWger {
  /** id do exercício-base. */
  exercise: number;
  image?: string | null;
  thumbnails?: { small?: string | null } | null;
  is_main?: boolean;
}

export interface ExercicioWger {
  id: number;
  nome: string;
  grupo: GrupoMuscular;
  /** Autor do exercício no wger. Obrigatório mostrar (licença CC-BY-SA). */
  autor: string;
  /** Músculos principais e secundários, em português. */
  musculos: string[];
  secundarios: string[];
  /** Equipamentos, em português ("Peso do corpo" quando não usa nenhum). */
  equipamentos: string[];
  /** URL da miniatura, só quando vem da mesma origem da API configurada. */
  miniatura?: string;
  /** "Como fazer" em texto puro, um passo por item (curto, para caber no cache local). */
  passos?: string[];
}

/** Ids fixos dos músculos do wger (`/muscle/`) com o nome que o ColaFit mostra. */
const MUSCULOS: Record<number, string> = {
  1: "Bíceps",
  2: "Ombros",
  3: "Serrátil",
  4: "Peitoral",
  5: "Tríceps",
  6: "Abdominais",
  7: "Panturrilha",
  8: "Glúteos",
  9: "Trapézio",
  10: "Quadríceps",
  11: "Posteriores da coxa",
  12: "Dorsais",
  13: "Braquial",
  14: "Oblíquos",
  15: "Sóleo",
};

/** Ids fixos dos equipamentos do wger (`/equipment/`) com o nome em português. */
const EQUIPAMENTOS: Record<number, string> = {
  1: "Barra",
  2: "Barra W",
  3: "Halteres",
  4: "Colchonete",
  5: "Bola suíça",
  6: "Barra fixa",
  7: "Peso do corpo",
  8: "Banco",
  9: "Banco inclinado",
  10: "Kettlebell",
  11: "Elástico",
  12: "Polia",
};

/** Opções do filtro de equipamento, em ordem alfabética. */
export const NOMES_EQUIPAMENTO: readonly string[] = Object.values(EQUIPAMENTOS).sort((a, b) =>
  a.localeCompare(b, "pt-BR"),
);

function nomesPorId(ids: readonly number[] | undefined, tabela: Record<number, string>): string[] {
  const nomes = (ids ?? []).map((id) => tabela[id]).filter((n): n is string => Boolean(n));
  return [...new Set(nomes)];
}

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodificarEntidade(_: string, corpo: string): string {
  if (corpo[0] === "#") {
    const hex = corpo[1]?.toLowerCase() === "x";
    const codigo = Number.parseInt(corpo.slice(hex ? 2 : 1), hex ? 16 : 10);
    try {
      return Number.isFinite(codigo) ? String.fromCodePoint(codigo) : "";
    } catch {
      return "";
    }
  }
  return ENTIDADES[corpo.toLowerCase()] ?? "";
}

/**
 * Converte o HTML do "como fazer" em passos de texto puro. Tags viram quebra de linha ou somem,
 * entidades são decodificadas e o resultado nunca é tratado como HTML. Limita a quantidade de
 * passos e o total de caracteres (o catálogo inteiro mora no `localStorage`).
 */
export function htmlParaPassos(
  html: string | null | undefined,
  { maxPassos = 6, maxCaracteres = 600 }: { maxPassos?: number; maxCaracteres?: number } = {},
): string[] {
  if (!html) return [];
  const linhas = html
    .replace(/<\s*(?:br|\/p|\/li|\/div|\/h[1-6]|\/ol|\/ul)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, decodificarEntidade)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const passos: string[] = [];
  let restante = maxCaracteres;
  for (const linha of linhas) {
    if (passos.length >= maxPassos || restante <= 0) break;
    if (linha.length <= restante) {
      passos.push(linha);
      restante -= linha.length;
    } else {
      passos.push(`${linha.slice(0, Math.max(1, restante - 1)).trimEnd()}…`);
      break;
    }
  }
  return passos;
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
  imagens: readonly ImagemWger[] = [],
  opcoes: { origemImagens?: string } = {},
): ExercicioWger[] {
  const basePorId = new Map(bases.map((b) => [b.id, b]));
  const miniaturaPorId = miniaturasPorExercicio(imagens, opcoes.origemImagens);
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

    const item: ExercicioWger = {
      id: base.id,
      nome,
      grupo,
      autor: t.license_author?.trim() || "wger.de",
      musculos: nomesPorId(base.muscles, MUSCULOS),
      secundarios: nomesPorId(base.muscles_secondary, MUSCULOS),
      equipamentos: nomesPorId(base.equipment, EQUIPAMENTOS),
    };
    const miniatura = miniaturaPorId.get(base.id);
    if (miniatura) item.miniatura = miniatura;
    const passos = htmlParaPassos(t.description);
    if (passos.length) item.passos = passos;
    saida.push(item);
  }

  return saida.sort((a, b) => normalizarNome(a.nome).localeCompare(normalizarNome(b.nome)));
}

/**
 * Uma miniatura por exercício (a marcada como principal, senão a primeira). Só aceita URL
 * https (ou http em localhost) e, quando `origem` é informada, só da mesma origem da API: uma
 * resposta não pode fazer o app carregar imagens de outro host.
 */
function miniaturasPorExercicio(
  imagens: readonly ImagemWger[],
  origem: string | undefined,
): Map<number, string> {
  const porId = new Map<number, { url: string; principal: boolean }>();
  for (const img of imagens) {
    const url = img.thumbnails?.small || img.image;
    if (!url || !urlDeImagemValida(url, origem)) continue;
    const atual = porId.get(img.exercise);
    if (!atual || (!atual.principal && img.is_main)) {
      porId.set(img.exercise, { url, principal: Boolean(img.is_main) });
    }
  }
  return new Map([...porId].map(([id, v]) => [id, v.url]));
}

function urlDeImagemValida(bruta: string, origem: string | undefined): boolean {
  try {
    const url = new URL(bruta);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return false;
    return origem === undefined || url.origin === origem;
  } catch {
    return false;
  }
}

/**
 * Busca por nome sem acentos e sem diferenciar maiúsculas; todas as palavras digitadas precisam
 * aparecer ("rosca mart" acha "Rosca martelo"). Nomes que *começam* com o termo vêm primeiro.
 * Com termo vazio devolve os primeiros `limite` exercícios (do grupo, se houver filtro).
 */
export function buscarNoCatalogo(
  catalogo: readonly ExercicioWger[],
  termo: string,
  opcoes: { grupo?: GrupoMuscular | null; equipamento?: string | null; limite?: number } = {},
): ExercicioWger[] {
  const { grupo = null, equipamento = null, limite = 20 } = opcoes;
  const palavras = normalizarNome(termo).split(" ").filter(Boolean);
  const pool = catalogo.filter(
    (e) =>
      (!grupo || e.grupo === grupo) &&
      (!equipamento || (e.equipamentos ?? []).includes(equipamento)),
  );
  if (palavras.length === 0) return pool.slice(0, limite);

  const acertos: { e: ExercicioWger; comeca: boolean }[] = [];
  for (const e of pool) {
    const nome = normalizarNome(e.nome);
    if (palavras.every((p) => nome.includes(p))) {
      acertos.push({ e, comeca: nome.startsWith(palavras[0]!) });
    }
  }
  // sort estável: dentro de cada bloco mantém a ordem alfabética do catálogo
  acertos.sort((a, b) => Number(b.comeca) - Number(a.comeca));
  return acertos.slice(0, limite).map((a) => a.e);
}
