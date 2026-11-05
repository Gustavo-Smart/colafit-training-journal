import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { DIAS_SEMANA_ROTULOS, ROTULOS_FOCO, type RegistroTreino } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { BadgeGrupo, corGrupo } from "./ui-colafit";
import { AcoesTreino, TabelaResumo } from "./TreinoDetalhe";

/**
 * Card cronológico do histórico (RF-19): fechado mostra só data, grupos e duração;
 * ao tocar, abre exercícios, observações e ações (editar/copiar/excluir).
 */
export function ItemHistorico({ registro }: { registro: RegistroTreino }) {
  const [aberto, setAberto] = useState(false);
  const principal = registro.grupos_musculares[0];
  const duracao = formatarDuracao(estimarDuracaoMinutos(registro.exercicios, registro.foco));
  return (
    <article
      className="cartao cartao-faixa p-0"
      style={{ "--faixa": principal ? corGrupo(principal) : undefined } as React.CSSProperties}
    >
      <button
        type="button"
        className="flex min-h-24 w-full items-center gap-3 p-4 text-left active:bg-secondary/40"
        aria-label={`Treino de ${formatarDataPtBr(registro.data)}: ${registro.grupos_musculares.join(" e ")}`}
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <span className="flex w-8 shrink-0 flex-col items-center gap-1">
          <span className="font-display text-3xl font-bold leading-none">
            {Number(registro.data.slice(8))}
          </span>
          <span className="font-mono text-[9px] uppercase text-muted-foreground">
            {DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(registro.data)]?.slice(0, 3)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold">
            {registro.grupos_musculares.join(" + ")}
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
            {ROTULOS_FOCO[registro.foco]} · {registro.exercicios.length} exercícios
          </span>
        </span>
        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{duracao}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition ${aberto ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {aberto && (
        <div className="space-y-3 border-t px-4 pb-4 pt-3">
          <div className="flex flex-wrap gap-3">
            {registro.grupos_musculares.map((g) => (
              <BadgeGrupo key={g} grupo={g} />
            ))}
          </div>
          <TabelaResumo registro={registro} />
          {registro.observacoes && (
            <p className="text-sm italic text-muted-foreground">{registro.observacoes}</p>
          )}
          <AcoesTreino registro={registro} />
        </div>
      )}
    </article>
  );
}
