import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import {
  MAX_SERIES_REGISTRADAS,
  SERIES_PADRAO,
  criarLinhaVazia,
  type ItemExercicio,
} from "@/lib/dominio/constantes";
import { BuscaExercicioWger } from "./BuscaExercicioWger";
import { BotaoMotion } from "./motion/BotaoMotion";

interface Props {
  linhas: ItemExercicio[];
  onChange: (linhas: ItemExercicio[]) => void;
}

const seriesOuPadrao = (series: string) => (Number(series) > 0 ? series : SERIES_PADRAO);

function filtrarSeries(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 2);
  return digitos ? String(Math.min(Number(digitos), MAX_SERIES_REGISTRADAS)) : "";
}

/**
 * Lista editável de exercícios (nome, séries, repetições) usada no treino e nos modelos.
 * Em telas de 360–430px uma tabela de 3 colunas trunca nomes e repetições ("Até falha"),
 * então cada exercício vira um bloco: nome em largura total e, abaixo, séries + reps + remover.
 */
export function TabelaExercicios({ linhas, onChange }: Props) {
  const focarUltima = useRef(false);
  const campoNome = (el: HTMLInputElement | null, i: number) => {
    if (el && focarUltima.current && i === linhas.length - 1) {
      focarUltima.current = false;
      const detalhe = el.closest("details");
      if (detalhe) detalhe.open = true;
      el.focus();
    }
  };

  const atualizar = (i: number, p: Partial<ItemExercicio>) =>
    onChange(linhas.map((l, j) => (j === i ? { ...l, ...p } : l)));

  return (
    <div className="space-y-2">
      {linhas.map((l, i) => (
        <details key={i} className="editor-exercicio" open={i === 0 || undefined}>
          <summary className="flex min-h-11 items-center gap-2 py-1">
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1 break-words text-sm font-medium">
              {l.nome.trim() || "Novo exercício"}
            </span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {seriesOuPadrao(l.series)} × {l.repeticoes || "—"}
            </span>
            <ChevronDown
              className="seta-detalhe size-4 shrink-0 text-muted-foreground transition-transform"
              aria-hidden
            />
          </summary>
          <div className="mb-3 flex gap-2">
            <input
              ref={(el) => campoNome(el, i)}
              className="campo border-0 bg-transparent px-0 font-medium"
              placeholder="Ex: Supino reto"
              aria-label={`Exercício ${i + 1}`}
              value={l.nome}
              onChange={(e) => atualizar(i, { nome: e.target.value })}
            />
            <BotaoMotion
              nome={l.nome}
              variante="campo"
              detalhe={
                l.series || l.repeticoes
                  ? `${seriesOuPadrao(l.series)} × ${l.repeticoes || "—"}`
                  : ""
              }
            />
          </div>
          <div className="mb-2 grid grid-cols-[4.5rem_minmax(0,1fr)_2.75rem] items-end gap-2">
            <div>
              <span aria-hidden className="mb-2 block text-xs text-muted-foreground">
                Séries
              </span>
              <input
                className="campo bg-background px-1 text-center font-mono"
                placeholder={SERIES_PADRAO}
                inputMode="numeric"
                aria-label={`Séries do exercício ${i + 1}`}
                value={l.series}
                onChange={(e) => atualizar(i, { series: filtrarSeries(e.target.value) })}
              />
            </div>
            <div>
              <span aria-hidden className="mb-2 block text-xs text-muted-foreground">
                Repetições
              </span>
              <input
                className="campo bg-background font-mono"
                placeholder="10-12 ou 30s"
                aria-label={`Repetições do exercício ${i + 1}`}
                value={l.repeticoes}
                onChange={(e) => atualizar(i, { repeticoes: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="btn btn-fantasma size-11 p-0 hover:text-destructive"
              aria-label={`Remover exercício ${i + 1}`}
              onClick={() => onChange(linhas.filter((_, j) => j !== i))}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </details>
      ))}
      <button
        type="button"
        className="btn btn-sm btn-tracejado w-full"
        onClick={() => {
          focarUltima.current = true;
          onChange([...linhas, criarLinhaVazia()]);
        }}
      >
        <Plus className="size-4" /> Adicionar exercício
      </button>
      <BuscaExercicioWger linhas={linhas} onChange={onChange} />
    </div>
  );
}
