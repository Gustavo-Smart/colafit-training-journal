import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { DIAS_SEMANA_ROTULOS, type RegistroTreino } from "@/lib/dominio/constantes";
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
        className="w-full space-y-2 p-4 text-left active:bg-secondary/40"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <span className="flex items-baseline gap-2">
          <span className="font-display text-xl font-bold uppercase">
            {formatarDataPtBr(registro.data)}
          </span>
          <span className="text-xs text-muted-foreground">
            {DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(registro.data)]}
          </span>
          <span className="ml-auto font-mono text-sm text-primary">{duracao}</span>
          <ChevronDown
            className={`size-4 self-center text-muted-foreground transition ${aberto ? "rotate-180" : ""}`}
          />
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {registro.grupos_musculares.map((g) => (
            <BadgeGrupo key={g} grupo={g} />
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            {registro.exercicios.length} exercícios
          </span>
        </span>
      </button>
      {aberto && (
        <div className="space-y-3 border-t px-4 pb-4 pt-3">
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
