import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { DIAS_SEMANA_ROTULOS } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDataHojeLocal, obterDiaSemanaIndice } from "@/lib/dominio/datas";
import { useDados } from "@/lib/acoes";
import { Cabecalho } from "@/components/ui-colafit";
import { CalendarioMensal } from "@/components/CalendarioMensal";
import { ConviteInstalar } from "@/components/ConviteInstalar";
import { PainelDia } from "@/components/PainelDia";
import { CartaoMascote } from "@/components/mascote/CartaoMascote";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Diário de Treino — ColaFit" },
      {
        name: "description",
        content: "Calendário mensal dos seus treinos com marcadores por grupo muscular.",
      },
      { property: "og:title", content: "Diário de Treino — ColaFit" },
      {
        property: "og:description",
        content: "Registre e acompanhe seus treinos de musculação no calendário.",
      },
    ],
  }),
  component: Inicio,
});

function Inicio() {
  const { registros_treino } = useDados();
  // A data local só existe no cliente; evita divergência de hidratação com o SSR.
  const [hoje, setHoje] = useState("");
  const [selecionado, setSelecionado] = useState("");

  useEffect(() => {
    const h = obterDataHojeLocal();
    setHoje(h);
    setSelecionado(h);
  }, []);

  const registro = useMemo(
    () => registros_treino.find((r) => r.data === selecionado),
    [registros_treino, selecionado],
  );

  return (
    <>
      <Cabecalho
        titulo="Um treino de cada vez."
        contexto={
          hoje
            ? `${DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(hoje)]}, ${formatarDataPtBr(hoje)}`
            : "Diário de treino"
        }
        data={selecionado || undefined}
      />
      <ConviteInstalar />
      <main className="pagina-conteudo">
        {hoje ? (
          <>
            <CalendarioMensal
              registros={registros_treino}
              hoje={hoje}
              selecionado={selecionado}
              onSelecionar={setSelecionado}
            />
            <PainelDia data={selecionado} registro={registro} hoje={hoje} />
            <CartaoMascote registros={registros_treino} hoje={hoje} />
          </>
        ) : (
          <>
            <div className="cartao h-40 animate-pulse" aria-hidden />
            <div className="cartao h-32 animate-pulse" aria-hidden />
          </>
        )}
      </main>
    </>
  );
}
