import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { DIAS_SEMANA_ROTULOS, type RegistroTreino } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { corGrupo } from "./ui-colafit";
import { AcoesTreino, CabecalhoTreino, TabelaResumo } from "./TreinoDetalhe";

/** Card cronológico do histórico, com faixa na cor do grupo principal e exercícios expansíveis (RF-19). */
export function ItemHistorico({ registro }: { registro: RegistroTreino }) {
  const [aberto, setAberto] = useState(false);
  const principal = registro.grupos_musculares[0];
  return (
    <article
      className="cartao cartao-faixa space-y-3"
      style={{ "--faixa": principal ? corGrupo(principal) : undefined } as React.CSSProperties}
    >
      <button
        type="button"
        className="flex w-full flex-wrap items-baseline gap-x-2 text-left"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <h3 className="text-xl font-bold">{formatarDataPtBr(registro.data)}</h3>
        <span className="text-xs text-muted-foreground">
          {DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(registro.data)]}
        </span>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          {registro.exercicios.length} exercícios
          <ChevronDown className={`size-4 transition ${aberto ? "rotate-180" : ""}`} />
        </span>
      </button>
      <CabecalhoTreino registro={registro} />
      {aberto && (
        <>
          <TabelaResumo registro={registro} />
          {registro.observacoes && (
            <p className="text-sm italic text-muted-foreground">{registro.observacoes}</p>
          )}
        </>
      )}
      <AcoesTreino data={registro.data} />
    </article>
  );
}
