/**
 * Montagem de um movimento: equipamentos fixos no mundo, a trajetória das
 * peças móveis e os contatos entre o corpo e as peças.
 *
 * Este módulo só descreve dados (sem Three.js); a resolução geométrica fica em
 * outros módulos.
 */

/** Parte do corpo que toca uma peça. E = lado +x, D = lado −x, como em `Pose`. */
export type ParteContato =
  "maoE" | "maoD" | "peE" | "peD" | "tornozeloE" | "tornozeloD" | "costas" | "quadril";

export type TipoPegada = "pronada" | "supinada" | "neutra";

/** Valores das grandezas das peças; chaves no formato "<idDaPeça>.<grandeza>". */
export type Estado = Readonly<Record<string, number>>;

/** Equipamento da montagem. `abertura` é a distância (m) entre as mãos. */
export type Peca =
  | { id: string; tipo: "barra"; abertura: number }
  | { id: string; tipo: "polia"; alta: boolean; abertura: number; assento: boolean }
  | { id: string; tipo: "leg-press" }
  | { id: string; tipo: "cadeira-extensora" };

export interface Contato {
  parte: ParteContato;
  peca: string;
  ponto: string;
  tipo: "pegada" | "apoio";
  pegada?: TipoPegada;
  /** Afastamento esperado (m) entre o osso da pelve e o ponto do assento; só em quadril e costas. */
  folga?: number;
}

export interface Montagem {
  pecas: readonly Peca[];
  /** Estado das peças no instante `fase` (0 a 1) de uma repetição. */
  trajetoria(fase: number): Estado;
  contatos: readonly Contato[];
}

/** Id reservado do piso: só aceita `ponto: "plano"` e é apenas verificado (pés no piso). */
export const PECA_CHAO = "chao";

const PONTO_CHAO = "plano";

/** Grandezas de cada tipo de peça (leg-press em m, cadeira extensora em graus). */
export const GRANDEZAS: Record<Peca["tipo"], readonly string[]> = {
  barra: ["y", "z"],
  polia: ["y", "z"],
  "leg-press": ["avanco"],
  "cadeira-extensora": ["alavanca"],
};

/** Pontos de contato que cada tipo de peça oferece. */
export const PONTOS: Record<Peca["tipo"], readonly string[]> = {
  barra: ["maoE", "maoD"],
  polia: ["maoE", "maoD", "quadril"],
  "leg-press": ["peE", "peD", "quadril", "costas"],
  "cadeira-extensora": ["tornozeloE", "tornozeloD", "quadril", "costas"],
};

const suave = (x: number) => x * x * (3 - 2 * x);

/**
 * Monta uma trajetória cíclica a partir de quadros-chave. A fase é normalizada
 * para [0, 1), a interpolação entre quadros vizinhos é suave e o último quadro
 * volta ao primeiro em fase 1.
 */
export function trajetoriaPorQuadros(
  quadros: readonly { fase: number; estado: Estado }[],
): (fase: number) => Estado {
  const [primeiro, ...resto] = quadros;
  if (!primeiro) throw new Error("Trajetória sem quadros.");
  const chaves = Object.keys(primeiro.estado).sort();
  let anterior = primeiro;
  for (const q of resto) {
    if (!(q.fase > anterior.fase)) {
      throw new Error("As fases dos quadros devem ser estritamente crescentes.");
    }
    anterior = q;
  }
  for (const q of quadros) {
    const outras = Object.keys(q.estado).sort();
    if (outras.length !== chaves.length || outras.some((c, i) => c !== chaves[i])) {
      throw new Error("Todos os quadros devem ter as mesmas chaves.");
    }
  }

  // O último quadro volta ao primeiro, uma volta depois (fase + 1).
  const ciclo = [...quadros, { fase: primeiro.fase + 1, estado: primeiro.estado }];

  return (fase) => {
    const normal = fase - Math.floor(fase);
    const f = normal < primeiro.fase ? normal + 1 : normal;
    for (let i = 0; i + 1 < ciclo.length; i++) {
      const a = ciclo[i];
      const b = ciclo[i + 1];
      if (!a || !b || f >= b.fase) continue;
      const k = suave((f - a.fase) / (b.fase - a.fase));
      const estado: Record<string, number> = {};
      for (const c of chaves) {
        const va = a.estado[c] ?? 0;
        const vb = b.estado[c] ?? 0;
        estado[c] = va + (vb - va) * k;
      }
      return estado;
    }
    return { ...primeiro.estado };
  };
}

/** Garante que peças, pontos e grandezas da montagem existem; lança no primeiro erro. */
export function validarMontagem(m: Montagem): void {
  const porId = new Map<string, Peca>();
  for (const p of m.pecas) {
    if (p.id === PECA_CHAO) throw new Error(`O id de peça "${PECA_CHAO}" é reservado.`);
    if (porId.has(p.id)) throw new Error(`Peça duplicada: "${p.id}".`);
    porId.set(p.id, p);
  }

  for (const c of m.contatos) {
    if (c.peca === PECA_CHAO) {
      if (c.ponto !== PONTO_CHAO) {
        throw new Error(`Contato com o chão só aceita o ponto "${PONTO_CHAO}", não "${c.ponto}".`);
      }
      continue;
    }
    const peca = porId.get(c.peca);
    if (!peca) throw new Error(`Contato "${c.parte}" usa a peça inexistente "${c.peca}".`);
    if (!PONTOS[peca.tipo].includes(c.ponto)) {
      throw new Error(
        `Contato "${c.parte}": o ponto "${c.ponto}" não existe na peça "${peca.id}" (${peca.tipo}).`,
      );
    }
  }

  const estado = m.trajetoria(0);
  for (const p of m.pecas) {
    for (const g of GRANDEZAS[p.tipo]) {
      const chave = `${p.id}.${g}`;
      if (typeof estado[chave] !== "number") {
        throw new Error(`A trajetória em fase 0 não tem a grandeza "${chave}".`);
      }
    }
  }
}
