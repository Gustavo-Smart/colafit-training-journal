import { Link } from "@tanstack/react-router";
import { Play, Plus } from "lucide-react";
import type { RegistroTreino } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { DIAS_SEMANA_ROTULOS } from "@/lib/dominio/constantes";
import { AcoesTreino, CabecalhoTreino, TabelaResumo } from "./TreinoDetalhe";

/** Resumo do treino do dia selecionado no calendário (RF-08). */
export function PainelDia({
  data,
  registro,
}: {
  data: string;
  registro?: RegistroTreino | undefined;
}) {
  return (
    <section className="cartao space-y-3" aria-live="polite">
      <div className="flex items-baseline gap-2">
        <h3 className="text-xl font-bold">{formatarDataPtBr(data)}</h3>
        <span className="text-xs text-muted-foreground">
          {DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(data)]}
        </span>
      </div>
      {registro ? (
        <>
          <CabecalhoTreino registro={registro} />
          <TabelaResumo registro={registro} />
          {registro.observacoes && (
            <p className="text-sm italic text-muted-foreground">{registro.observacoes}</p>
          )}
          <Link
            to="/treino"
            search={{ data }}
            className="btn btn-primario w-full"
            aria-label={`Iniciar treino de ${formatarDataPtBr(data)}`}
          >
            <Play className="size-5" /> Iniciar treino
          </Link>
          <AcoesTreino registro={registro} />
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Nenhum treino registrado.</p>
          <Link
            to="/planejar"
            search={{ modo: "treino", data }}
            className="btn btn-sm btn-primario shrink-0"
          >
            <Plus className="size-4" /> Registrar treino
          </Link>
        </div>
      )}
    </section>
  );
}
