import { Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { criarLinhaVazia, type ItemExercicio } from "@/lib/dominio/constantes";
import { BotaoMotion } from "./motion/BotaoMotion";

interface Props {
  linhas: ItemExercicio[];
  onChange: (linhas: ItemExercicio[]) => void;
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
      el.focus();
    }
  };

  const atualizar = (i: number, p: Partial<ItemExercicio>) =>
    onChange(linhas.map((l, j) => (j === i ? { ...l, ...p } : l)));

  return (
    <div className="space-y-2">
      {linhas.map((l, i) => (
        <div key={i} className="space-y-2 rounded-lg border bg-background/40 p-2">
          <div className="flex gap-2">
            <input
              ref={(el) => campoNome(el, i)}
              className="campo"
              placeholder="Ex: Supino reto"
              aria-label={`Exercício ${i + 1}`}
              value={l.nome}
              onChange={(e) => atualizar(i, { nome: e.target.value })}
            />
            <BotaoMotion
              nome={l.nome}
              variante="campo"
              detalhe={
                l.series || l.repeticoes ? `${l.series || "3"} × ${l.repeticoes || "—"}` : ""
              }
            />
          </div>
          <div className="grid grid-cols-[4.5rem_1fr_2.25rem] items-end gap-2">
            <div>
              <span
                aria-hidden
                className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground"
              >
                Séries
              </span>
              <input
                className="campo px-1 text-center font-mono"
                placeholder="4"
                inputMode="numeric"
                aria-label={`Séries do exercício ${i + 1}`}
                value={l.series}
                onChange={(e) => atualizar(i, { series: e.target.value })}
              />
            </div>
            <div>
              <span
                aria-hidden
                className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground"
              >
                Repetições
              </span>
              <input
                className="campo font-mono"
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
        </div>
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
    </div>
  );
}
