import { History, Minus, Plus } from "lucide-react";
import { useState } from "react";
import {
  MAX_SERIES_REGISTRADAS,
  formatarCarga,
  lerCarga,
  lerRepeticoes,
  resumoSeries,
  volumeKg,
  type UltimoRegistro,
} from "@/lib/dominio/cargas";
import type { ItemExercicio, SerieFeita } from "@/lib/dominio/constantes";
import { formatarDataPtBr } from "@/lib/dominio/datas";

interface Props {
  exercicio: ItemExercicio;
  /** Cargas da última vez que este exercício foi registrado (para sugerir e repetir). */
  anterior: UltimoRegistro | null;
  /** Chamado ao sair de um campo, com todas as séries já convertidas (campos inválidos = null). */
  onSalvar: (series: SerieFeita[]) => void;
}

interface Linha {
  carga: string;
  reps: string;
}

const LIMITE_PLANEJADAS = 12;

const emTexto = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

function linhasIniciais(e: ItemExercicio): Linha[] {
  const planejadas = Math.min(Math.max(Number.parseInt(e.series, 10) || 3, 1), LIMITE_PLANEJADAS);
  const feitas = e.series_feitas ?? [];
  return Array.from({ length: Math.max(planejadas, feitas.length) }, (_, i) => ({
    carga: emTexto(feitas[i]?.carga ?? null),
    reps: emTexto(feitas[i]?.repeticoes ?? null),
  }));
}

const converter = (linhas: Linha[]): SerieFeita[] =>
  linhas.map((l) => ({ carga: lerCarga(l.carga), repeticoes: lerRepeticoes(l.reps) }));

/** Texto preenchido que não virou número: marca o campo em vez de descartar em silêncio. */
const invalido = (texto: string, valor: number | null) => texto.trim() !== "" && valor === null;

/**
 * Registro do que foi feito em cada série (carga em kg e repetições) do exercício atual do treino
 * ao vivo. Grava ao sair de um campo, sem botão de salvar: no meio do treino o usuário só digita
 * e segue. Mostra a última vez como sugestão e permite repeti-la com um toque.
 *
 * Quem usa deve dar um `key` que mude ao trocar de exercício, para reiniciar os campos.
 */
export function RegistroCargas({ exercicio, anterior, onSalvar }: Props) {
  const [linhas, setLinhas] = useState<Linha[]>(() => linhasIniciais(exercicio));
  const [salvo, setSalvo] = useState(false);

  const persistir = (proximas: Linha[]) => {
    onSalvar(converter(proximas));
    setSalvo(true);
  };
  const mudar = (proximas: Linha[]) => {
    setLinhas(proximas);
    setSalvo(false);
  };
  const editar = (i: number, parte: Partial<Linha>) =>
    mudar(linhas.map((l, j) => (j === i ? { ...l, ...parte } : l)));

  const repetirUltima = () => {
    if (!anterior) return;
    const total = Math.min(Math.max(linhas.length, anterior.series.length), MAX_SERIES_REGISTRADAS);
    const proximas = Array.from({ length: total }, (_, i) => {
      const atual = linhas[i] ?? { carga: "", reps: "" };
      const antes = anterior.series[i];
      return {
        carga: atual.carga.trim() ? atual.carga : emTexto(antes?.carga ?? null),
        reps: atual.reps.trim() ? atual.reps : emTexto(antes?.repeticoes ?? null),
      };
    });
    mudar(proximas);
    persistir(proximas);
  };

  const adicionar = () => {
    if (linhas.length >= MAX_SERIES_REGISTRADAS) return;
    mudar([...linhas, { carga: "", reps: "" }]);
  };
  const removerUltima = () => {
    if (linhas.length <= 1) return;
    const proximas = linhas.slice(0, -1);
    mudar(proximas);
    persistir(proximas);
  };

  const volume = volumeKg(converter(linhas));

  return (
    <section aria-label="Cargas do exercício" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="rotulo mb-0">Cargas</h3>
        <span role="status" aria-live="polite" className="text-[11px] text-muted-foreground">
          {salvo ? "Salvo neste aparelho" : ""}
        </span>
      </div>

      {anterior && (
        <div className="flex items-start gap-2 rounded-md bg-muted/40 p-2.5 text-xs">
          <History className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1 break-words text-muted-foreground">
            <span className="font-medium text-foreground">
              Última vez ({formatarDataPtBr(anterior.data)}):
            </span>{" "}
            {resumoSeries(anterior.series)}
          </p>
          <button
            type="button"
            className="btn btn-sm btn-secundario shrink-0"
            onClick={repetirUltima}
          >
            Repetir
          </button>
        </div>
      )}

      <div className="space-y-2">
        {linhas.map((l, i) => {
          const carga = lerCarga(l.carga);
          const reps = lerRepeticoes(l.reps);
          const antes = anterior?.series[i];
          return (
            <div
              key={i}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2"
            >
              <span className="font-mono text-xs text-muted-foreground">{i + 1}ª</span>
              <div className="relative">
                <input
                  className="campo w-full pr-9 text-right font-mono"
                  inputMode="decimal"
                  placeholder={antes?.carga != null ? emTexto(antes.carga) : "0"}
                  aria-label={`Carga da série ${i + 1} em kg`}
                  aria-invalid={invalido(l.carga, carga) || undefined}
                  value={l.carga}
                  onChange={(e) => editar(i, { carga: e.target.value })}
                  onBlur={() => persistir(linhas)}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                >
                  kg
                </span>
              </div>
              <div className="relative">
                <input
                  className="campo w-full pr-12 text-right font-mono"
                  inputMode="numeric"
                  placeholder={antes?.repeticoes != null ? String(antes.repeticoes) : "0"}
                  aria-label={`Repetições feitas na série ${i + 1}`}
                  aria-invalid={invalido(l.reps, reps) || undefined}
                  value={l.reps}
                  onChange={(e) => editar(i, { reps: e.target.value })}
                  onBlur={() => persistir(linhas)}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                >
                  reps
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {linhas.some(
        (l) => invalido(l.carga, lerCarga(l.carga)) || invalido(l.reps, lerRepeticoes(l.reps)),
      ) && (
        <p role="alert" className="text-xs text-destructive">
          Use só números (ex.: 12,5). O que não for número não é salvo.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-sm btn-fantasma"
          onClick={adicionar}
          disabled={linhas.length >= MAX_SERIES_REGISTRADAS}
        >
          <Plus className="size-4" aria-hidden /> Série
        </button>
        <button
          type="button"
          className="btn btn-sm btn-fantasma"
          onClick={removerUltima}
          disabled={linhas.length <= 1}
          aria-label="Remover a última série"
        >
          <Minus className="size-4" aria-hidden /> Série
        </button>
        {volume > 0 && (
          <span className="ml-auto font-mono text-xs text-muted-foreground">
            Volume: {formatarCarga(volume)}
          </span>
        )}
      </div>
    </section>
  );
}
