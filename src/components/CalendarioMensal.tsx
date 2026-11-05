import { CalendarCheck2, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { GRUPOS_MUSCULARES, type RegistroTreino } from "@/lib/dominio/constantes";
import {
  adicionarDias,
  diasNoMes,
  formatarDataPtBr,
  inicioDaSemana,
  montarData,
  NOMES_MESES,
} from "@/lib/dominio/datas";
import { corGrupo } from "./ui-colafit";

interface Props {
  registros: RegistroTreino[];
  /** Data de hoje (YYYY-MM-DD); define a semana inicial e o destaque do dia atual. */
  hoje: string;
  selecionado: string;
  onSelecionar: (data: string) => void;
}

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA_CURTA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MAX_PONTOS = 3;

const paraAnoMes = (data: string) => {
  const [ano = 2026, mes = 1] = data.split("-").map(Number);
  return { ano, mes };
};

const plural = (n: number, singular: string, pluralForma: string) =>
  `${n} ${n === 1 ? singular : pluralForma}`;

/**
 * Calendário em dois estados: faixa da semana (padrão, ocupa uma linha) e mês completo.
 * O treino do dia é o conteúdo principal da tela inicial, então o calendário começa recolhido.
 */
export function CalendarioMensal({ registros, hoje, selecionado, onSelecionar }: Props) {
  const [expandido, setExpandido] = useState(false);
  // Qualquer data dentro da semana/mês exibido; as setas movem esta âncora.
  const [ancora, setAncora] = useState(selecionado || hoje);
  const porData = useMemo(() => new Map(registros.map((r) => [r.data, r])), [registros]);

  const { ano, mes } = paraAnoMes(ancora);
  const inicioSemana = inicioDaSemana(ancora);
  const diasDaSemana = Array.from({ length: 7 }, (_, i) => adicionarDias(inicioSemana, i));
  // Semana que cruza dois meses: o título segue o dia do meio (quinta).
  const tituloData = expandido ? ancora : diasDaSemana[4]!;
  const titulo = paraAnoMes(tituloData);

  const primeiroDiaSemana = new Date(ano, mes - 1, 1).getDay();
  const totalDiasMes = diasNoMes(ano, mes);
  const celulasMes = [
    ...Array<null>(primeiroDiaSemana).fill(null),
    ...Array.from({ length: totalDiasMes }, (_, i) => montarData(ano, mes, i + 1)),
  ];

  const mover = (delta: number) =>
    setAncora((atual) => {
      if (!expandido) return adicionarDias(atual, delta * 7);
      const { ano: a, mes: m } = paraAnoMes(atual);
      const alvo = new Date(a, m - 1 + delta, 1);
      return montarData(alvo.getFullYear(), alvo.getMonth() + 1, 1);
    });

  const irParaHoje = () => {
    setAncora(hoje);
    onSelecionar(hoje);
  };

  const alternar = () => {
    // Ao recolher, volta para a semana do dia selecionado (ou de hoje) para não "perder" o foco.
    if (expandido) setAncora(selecionado || hoje);
    setExpandido((e) => !e);
  };

  const treinosNoPeriodo = expandido
    ? celulasMes.filter((d) => d && porData.has(d)).length
    : diasDaSemana.filter((d) => porData.has(d)).length;
  const resumo = expandido
    ? plural(treinosNoPeriodo, "treino no mês", "treinos no mês")
    : plural(treinosNoPeriodo, "treino na semana", "treinos na semana");

  const gruposDoMes = GRUPOS_MUSCULARES.filter((g) =>
    celulasMes.some((d) => d && porData.get(d)?.grupos_musculares.includes(g)),
  );

  const renderDia = (data: string, rotuloSemana?: string) => {
    const registro = porData.get(data);
    const ativo = data === selecionado;
    const eHoje = data === hoje;
    const destaque = ativo
      ? "bg-primary text-primary-foreground"
      : eHoje
        ? "bg-secondary text-primary ring-1 ring-primary/50"
        : "hover:bg-secondary";
    const grupos = registro?.grupos_musculares.slice(0, MAX_PONTOS) ?? [];
    return (
      <button
        key={data}
        type="button"
        onClick={() => onSelecionar(data)}
        aria-pressed={ativo}
        aria-label={`${formatarDataPtBr(data)}${registro ? `, treino de ${registro.grupos_musculares.join(" e ")}` : ""}`}
        className={`flex flex-col items-center justify-center gap-2 rounded-[0.85rem] font-mono text-base transition active:scale-95 ${
          rotuloSemana ? "h-[4.5rem]" : "h-12"
        } ${destaque}`}
      >
        {rotuloSemana && (
          <span aria-hidden className="font-sans text-[10px] font-medium opacity-70">
            {rotuloSemana}
          </span>
        )}
        <span>{Number(data.slice(8))}</span>
        <span className="flex h-1.5 gap-0.5">
          {grupos.map((g) => (
            <span
              key={g}
              data-grupo={g}
              className="size-1.5 rounded-full"
              // Sobre o dia selecionado (fundo laranja) o ponto ganha um anel para não sumir.
              style={{ background: corGrupo(g), boxShadow: ativo ? "0 0 0 1px #0006" : undefined }}
            />
          ))}
        </span>
      </button>
    );
  };

  return (
    <section aria-label="Calendário de treinos">
      <div className="mb-2 flex items-center gap-0.5">
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-sm font-semibold leading-tight" aria-live="polite">
            {NOMES_MESES[titulo.mes - 1]}{" "}
            <span className="text-xs text-muted-foreground">{titulo.ano}</span>
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-fantasma p-0"
          onClick={irParaHoje}
          aria-label="Hoje"
        >
          <CalendarCheck2 className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-fantasma p-0"
          onClick={() => mover(-1)}
          aria-label={expandido ? "Mês anterior" : "Semana anterior"}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          className="btn btn-sm btn-fantasma p-0"
          onClick={() => mover(1)}
          aria-label={expandido ? "Próximo mês" : "Próxima semana"}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {expandido ? (
        <div className="grid grid-cols-7 gap-1 text-center">
          {SEMANA.map((d, i) => (
            <span key={i} aria-hidden className="py-1 font-mono text-xs text-muted-foreground">
              {d}
            </span>
          ))}
          {celulasMes.map((data, i) => (data ? renderDia(data) : <span key={`vazio-${i}`} />))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1 text-center">
          {diasDaSemana.map((data, i) => renderDia(data, SEMANA_CURTA[i]))}
        </div>
      )}

      {expandido && gruposDoMes.length > 0 && (
        <ul
          className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-3"
          aria-label="Legenda de cores"
        >
          {gruposDoMes.map((g) => (
            <li key={g} className="flex items-center gap-1 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: corGrupo(g) }} />
              {g}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{resumo}</p>
        <button
          type="button"
          className="btn btn-sm btn-fantasma gap-1 px-1 text-primary"
          onClick={alternar}
          aria-expanded={expandido}
          aria-label={expandido ? "Recolher para a semana" : "Ver o mês completo"}
        >
          {expandido ? "Ver semana" : "Ver mês"}
          <ChevronDown
            className={`size-3.5 transition ${expandido ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      </div>
    </section>
  );
}
