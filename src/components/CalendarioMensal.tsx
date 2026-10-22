import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { GRUPOS_MUSCULARES, type RegistroTreino } from "@/lib/dominio/constantes";
import { diasNoMes, formatarDataPtBr, montarData, NOMES_MESES } from "@/lib/dominio/datas";
import { corGrupo } from "./ui-colafit";

interface Props {
  registros: RegistroTreino[];
  /** Data de hoje (YYYY-MM-DD); define o mês inicial e o destaque do dia atual. */
  hoje: string;
  selecionado: string;
  onSelecionar: (data: string) => void;
}

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

const paraAnoMes = (data: string) => {
  const [ano = 2026, mes = 1] = data.split("-").map(Number);
  return { ano, mes };
};

export function CalendarioMensal({ registros, hoje, selecionado, onSelecionar }: Props) {
  const [visivel, setVisivel] = useState(() => paraAnoMes(selecionado || hoje));
  const porData = useMemo(() => new Map(registros.map((r) => [r.data, r])), [registros]);

  const primeiroDiaSemana = new Date(visivel.ano, visivel.mes - 1, 1).getDay();
  const total = diasNoMes(visivel.ano, visivel.mes);
  const celulas = [
    ...Array<null>(primeiroDiaSemana).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];

  const mover = (delta: number) =>
    setVisivel(({ ano, mes }) => {
      const n = mes + delta;
      if (n < 1) return { ano: ano - 1, mes: 12 };
      if (n > 12) return { ano: ano + 1, mes: 1 };
      return { ano, mes: n };
    });

  const irParaHoje = () => {
    setVisivel(paraAnoMes(hoje));
    onSelecionar(hoje);
  };

  return (
    <section className="cartao p-3 min-[360px]:p-4" aria-label="Calendário mensal de treinos">
      <div className="mb-3 flex items-center gap-1 min-[360px]:gap-2">
        <button
          type="button"
          className="btn btn-sm btn-fantasma"
          onClick={() => mover(-1)}
          aria-label="Mês anterior"
        >
          <ChevronLeft className="size-4" />
        </button>
        <h2 className="min-w-0 flex-1 text-center text-2xl font-bold" aria-live="polite">
          {NOMES_MESES[visivel.mes - 1]}{" "}
          <span className="font-mono text-base text-muted-foreground">{visivel.ano}</span>
        </h2>
        <button
          type="button"
          className="btn btn-sm btn-fantasma"
          onClick={() => mover(1)}
          aria-label="Próximo mês"
        >
          <ChevronRight className="size-4" />
        </button>
        <button type="button" className="btn btn-sm btn-secundario" onClick={irParaHoje}>
          Hoje
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {SEMANA.map((d, i) => (
          <span key={i} aria-hidden className="py-1 font-mono text-[10px] text-muted-foreground">
            {d}
          </span>
        ))}
        {celulas.map((dia, i) => {
          if (!dia) return <span key={`vazio-${i}`} />;
          const data = montarData(visivel.ano, visivel.mes, dia);
          const registro = porData.get(data);
          const ativo = data === selecionado;
          const eHoje = data === hoje;
          const destaque = ativo
            ? "bg-primary text-primary-foreground"
            : eHoje
              ? "bg-secondary text-primary ring-1 ring-primary/50"
              : "hover:bg-secondary";
          return (
            <button
              key={data}
              type="button"
              onClick={() => onSelecionar(data)}
              aria-pressed={ativo}
              aria-label={`${formatarDataPtBr(data)}${registro ? `, treino de ${registro.grupos_musculares.join(" e ")}` : ""}`}
              className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg font-mono text-sm transition ${destaque}`}
            >
              {dia}
              <span
                data-grupo={registro?.grupos_musculares[0]}
                className="size-1.5 rounded-full"
                style={{
                  background: registro ? corGrupo(registro.grupos_musculares[0]!) : "transparent",
                }}
              />
            </button>
          );
        })}
      </div>

      <ul
        className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-3"
        aria-label="Legenda de cores"
      >
        {GRUPOS_MUSCULARES.map((g) => (
          <li key={g} className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: corGrupo(g) }} />
            {g}
          </li>
        ))}
      </ul>
    </section>
  );
}
