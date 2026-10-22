import { createFileRoute, Link } from "@tanstack/react-router";
import { limparRegistros, useDados } from "@/lib/acoes";
import { Cabecalho } from "@/components/ui-colafit";
import { ItemHistorico } from "@/components/ItemHistorico";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — Diário de Treino" },
      {
        name: "description",
        content: "Todos os seus treinos em ordem cronológica, do mais recente ao mais antigo.",
      },
      { property: "og:title", content: "Histórico — Diário de Treino" },
      { property: "og:description", content: "Revise, edite ou copie treinos anteriores." },
    ],
  }),
  component: PaginaHistorico,
});

function PaginaHistorico() {
  const { registros_treino, pronto } = useDados();
  const lista = [...registros_treino].sort((a, b) => b.data.localeCompare(a.data));
  const subtitulo = !pronto
    ? " "
    : lista.length === 1
      ? "1 treino registrado"
      : `${lista.length} treinos registrados`;

  return (
    <>
      <Cabecalho titulo="Histórico" subtitulo={subtitulo} />
      <div className="space-y-3 px-4">
        {pronto && !lista.length && (
          <div className="cartao space-y-3 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum registro ainda. Adicione seu primeiro treino.
            </p>
            <Link to="/planejar" search={{ modo: "treino" }} className="btn btn-primario">
              Registrar primeiro treino
            </Link>
          </div>
        )}
        {lista.map((r) => (
          <ItemHistorico key={r.id} registro={r} />
        ))}
        {lista.length > 0 && (
          <button
            type="button"
            className="btn btn-perigo mt-6 w-full"
            onClick={() => {
              if (
                !window.confirm(
                  "Atenção: todos os treinos serão apagados de forma irreversível. Continuar?",
                )
              )
                return;
              if (!window.confirm("Tem certeza absoluta? Confirme para limpar todo o histórico."))
                return;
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
