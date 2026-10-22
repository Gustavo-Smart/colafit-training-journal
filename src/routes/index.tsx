import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Dumbbell, Plus, Repeat, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { GRUPOS_MUSCULARES } from "@/lib/dominio/constantes";
import { diasNoMes, formatarDataPtBr, montarData, NOMES_MESES, obterDataHojeLocal } from "@/lib/dominio/datas";
import { useDados } from "@/lib/acoes";
import { Cabecalho, corGrupo } from "@/components/ui-colafit";
import { AcoesTreino, CabecalhoTreino, TabelaResumo } from "@/components/TreinoDetalhe";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Diário de Treino — ColaFit" },
      { name: "description", content: "Calendário mensal dos seus treinos com marcadores por grupo muscular." },
      { property: "og:title", content: "Diário de Treino — ColaFit" },
      { property: "og:description", content: "Registre e acompanhe seus treinos de musculação no calendário." },
    ],
  }),
  component: Inicio,
});

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

function Inicio() {
  const { registros_treino } = useDados();
  const [hoje, setHoje] = useState("");
  const [mes, setMes] = useState({ ano: 2026, mes: 1 });
  const [selecionado, setSelecionado] = useState("");
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const h = obterDataHojeLocal();
    const [a = 2026, m = 1] = h.split("-").map(Number);
    setHoje(h);
    setSelecionado(h);
    setMes({ ano: a, mes: m });
  }, []);

  const porData = useMemo(() => new Map(registros_treino.map((r) => [r.data, r])), [registros_treino]);
  const inicioSemana = new Date(mes.ano, mes.mes - 1, 1).getDay();
  const total = diasNoMes(mes.ano, mes.mes);
  const celulas = [...Array(inicioSemana).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];

  const mover = (d: number) =>
    setMes(({ ano, mes: m }) => {
      const n = m + d;
      return n < 1 ? { ano: ano - 1, mes: 12 } : n > 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: n };
    });
  const irHoje = () => {
    const [a = 2026, m = 1] = hoje.split("-").map(Number);
    setMes({ ano: a, mes: m });
    setSelecionado(hoje);
  };

  const registro = selecionado ? porData.get(selecionado) : undefined;

  return (
    <>
      <Cabecalho titulo="Diário de Treino" subtitulo="Sua consistência, dia após dia." />
      <div className="space-y-4 px-4">
        <section className="cartao">
          <div className="mb-3 flex items-center gap-2">
            <button className="btn btn-sm btn-fantasma" onClick={() => mover(-1)} aria-label="Mês anterior">
              <ChevronLeft className="size-4" />
            </button>
            <h2 className="flex-1 text-center text-2xl font-bold">
              {NOMES_MESES[mes.mes - 1]} <span className="font-mono text-base text-muted-foreground">{mes.ano}</span>
            </h2>
            <button className="btn btn-sm btn-fantasma" onClick={() => mover(1)} aria-label="Próximo mês">
              <ChevronRight className="size-4" />
            </button>
            <button className="btn btn-sm btn-secundario" onClick={irHoje}>Hoje</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {SEMANA.map((d, i) => (
              <span key={i} className="py-1 font-mono text-[10px] text-muted-foreground">{d}</span>
            ))}
            {celulas.map((dia, i) => {
              if (!dia) return <span key={`v${i}`} />;
              const data = montarData(mes.ano, mes.mes, dia);
              const r = porData.get(data);
              const ativo = data === selecionado;
              return (
                <button
                  key={data}
                  onClick={() => setSelecionado(data)}
                  aria-label={formatarDataPtBr(data)}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg font-mono text-sm transition ${
                    ativo ? "bg-primary text-primary-foreground" : data === hoje ? "bg-secondary text-primary" : "hover:bg-secondary"
                  }`}
                >
                  {dia}
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: r ? corGrupo(r.grupos_musculares[0]!) : "transparent" }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-3">
            {GRUPOS_MUSCULARES.map((g) => (
              <span key={g} className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: corGrupo(g) }} />
                {g}
              </span>
            ))}
          </div>
        </section>

        {selecionado && (
          <section className="cartao space-y-3">
            <h3 className="text-xl font-bold">{formatarDataPtBr(selecionado)}</h3>
            {registro ? (
              <>
                <CabecalhoTreino registro={registro} />
                <TabelaResumo registro={registro} />
                {registro.observacoes && <p className="text-sm italic text-muted-foreground">{registro.observacoes}</p>}
                <AcoesTreino data={registro.data} />
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Nenhum treino registrado em {formatarDataPtBr(selecionado)}.</p>
                <Link to="/planejar" search={{ modo: "treino", data: selecionado }} className="btn btn-primario w-full">
                  <Plus className="size-4" /> Registrar treino nesse dia
                </Link>
              </>
            )}
          </section>
        )}
      </div>

      <div className="fixed bottom-20 z-40 w-full max-w-md">
        <div className="relative flex flex-col items-end gap-2 px-4">
          {menu && (
            <div className="flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-2">
              <Link to="/planejar" search={selecionado ? { modo: "treino", data: selecionado } : { modo: "treino" }} className="btn btn-secundario border">
                <Dumbbell className="size-4" /> Treino avulso
              </Link>
              <Link to="/planejar" search={{ modo: "ciclo" }} className="btn btn-secundario border">
                <Repeat className="size-4" /> Novo ciclo de treino
              </Link>
            </div>
          )}
          <button
            onClick={() => setMenu((m) => !m)}
            aria-label="Novo treino"
            className="fab btn btn-primario size-14 rounded-full p-0"
          >
            {menu ? <X className="size-6" /> : <Plus className="size-6" />}
          </button>
        </div>
      </div>
    </>
  );
}
