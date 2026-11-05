import { Link } from "@tanstack/react-router";
import { CalendarPlus, Clock3, Dumbbell, Play, Plus } from "lucide-react";
import { ROTULOS_FOCO, type RegistroTreino } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { DIAS_SEMANA_ROTULOS } from "@/lib/dominio/constantes";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { BadgeGrupo } from "./ui-colafit";
import { AcoesTreino, TabelaResumo } from "./TreinoDetalhe";

/** Resumo do treino do dia selecionado no calendário (RF-08). */
export function PainelDia({
  data,
  registro,
  hoje,
}: {
  data: string;
  registro?: RegistroTreino | undefined;
  hoje?: string;
}) {
  return (
    <div className="space-y-6" aria-live="polite">
      {registro ? (
        <>
          <section className="treino-destaque" aria-label="Treino do dia">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="sobretitulo">
                {data === hoje ? "Hoje" : formatarDataPtBr(data)} · Seu treino
              </p>
              <span className="pilula bg-card">{ROTULOS_FOCO[registro.foco]}</span>
            </div>
            <h2 className="my-5 break-words font-display text-5xl font-extrabold leading-none tracking-tight">
              {registro.grupos_musculares.map((grupo, i) => (
                <span key={grupo}>
                  {i > 0 && (
                    <>
                      {" +"}
                      <br />
                    </>
                  )}
                  {grupo}
                </span>
              ))}
            </h2>
            <div className="flex flex-wrap gap-3">
              {registro.grupos_musculares.map((g) => (
                <BadgeGrupo key={g} grupo={g} />
              ))}
            </div>
            <div className="my-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Dumbbell className="size-4" aria-hidden />
                {registro.exercicios.length} exercícios
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-4" aria-hidden />
                {formatarDuracao(estimarDuracaoMinutos(registro.exercicios, registro.foco))}
              </span>
            </div>
            <Link
              to="/treino"
              search={{ data }}
              className="btn btn-primario w-full"
              aria-label={`Iniciar treino de ${formatarDataPtBr(data)}`}
            >
              <Play className="size-4" aria-hidden /> Iniciar treino
            </Link>
          </section>
          <section aria-label="Exercícios do dia" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-bold">Exercícios do dia</h2>
              <span className="text-xs text-muted-foreground">Séries × reps</span>
            </div>
            <TabelaResumo registro={registro} />
            {registro.observacoes && (
              <p className="break-words text-sm leading-relaxed text-muted-foreground">
                {registro.observacoes}
              </p>
            )}
            <AcoesTreino registro={registro} />
          </section>
        </>
      ) : (
        <section className="cartao space-y-4 py-9 text-center">
          <CalendarPlus className="mx-auto size-8 text-primary" strokeWidth={1.5} aria-hidden />
          <div>
            <p className="sobretitulo">
              {DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(data)]} · {formatarDataPtBr(data)}
            </p>
            <h2 className="mt-2 text-3xl font-bold">Uma página em branco.</h2>
          </div>
          <p className="text-sm text-muted-foreground">Nenhum treino registrado.</p>
          <Link
            to="/planejar"
            search={{ modo: "treino", data }}
            className="btn btn-primario w-full"
          >
            <Plus className="size-4" /> Registrar treino
          </Link>
        </section>
      )}
    </div>
  );
}
