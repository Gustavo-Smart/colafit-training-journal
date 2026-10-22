import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { limparRegistros, useDados } from "@/lib/acoes";
import { formatarDataPtBr, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { DIAS_SEMANA_ROTULOS, type RegistroTreino } from "@/lib/dominio/constantes";
import { Cabecalho } from "@/components/ui-colafit";
import { AcoesTreino, CabecalhoTreino, TabelaResumo } from "@/components/TreinoDetalhe";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — Diário de Treino" },
      { name: "description", content: "Todos os seus treinos em ordem cronológica, do mais recente ao mais antigo." },
      { property: "og:title", content: "Histórico — Diário de Treino" },
      { property: "og:description", content: "Revise, edite ou copie treinos anteriores." },
    ],
  }),
  component: PaginaHistorico,
});

function ItemHistorico({ registro }: { registro: RegistroTreino }) {
  const [aberto, setAberto] = useState(false);
  return (
    <article className="cartao space-y-3">
      <button className="flex w-full items-baseline gap-2 text-left" onClick={() => setAberto((a) => !a)}>
        <h3 className="text-xl font-bold">{formatarDataPtBr(registro.data)}</h3>
        <span className="text-xs text-muted-foreground">{DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(registro.data)]}</span>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          {registro.exercicios.length} exercícios
          <ChevronDown className={`size-4 transition ${aberto ? "rotate-180" : ""}`} />
        </span>
      </button>
      <CabecalhoTreino registro={registro} />
      {aberto && <TabelaResumo registro={registro} />}
      <AcoesTreino data={registro.data} />
    </article>
  );
}

function PaginaHistorico() {
  const { registros_treino, pronto } = useDados();
  const lista = [...registros_treino].sort((a, b) => b.data.localeCompare(a.data));
  return (
    <>
      <Cabecalho titulo="Histórico" subtitulo={pronto ? `${lista.length} treinos registrados` : " "} />
      <div className="space-y-3 px-4">
        {pronto && !lista.length && (
          <div className="cartao space-y-3 text-center">
            <p className="text-sm text-muted-foreground">Nenhum treino registrado ainda.</p>
            <Link to="/planejar" search={{ modo: "treino" }} className="btn btn-primario">Registrar primeiro treino</Link>
          </div>
        )}
        {lista.map((r) => (
          <ItemHistorico key={r.id} registro={r} />
        ))}
        {lista.length > 0 && (
          <button
            className="btn btn-perigo mt-6 w-full"
            onClick={() => {
              if (!window.confirm("Atenção: todos os treinos serão apagados de forma irreversível. Continuar?")) return;
              if (!window.confirm("Tem certeza absoluta? Confirme para limpar todo o histórico.")) return;
              void limparRegistros();
            }}
          >
            Limpar todo o histórico
          </button>
        )}
      </div>
    </>
  );
}
