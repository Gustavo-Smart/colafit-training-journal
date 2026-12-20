import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FileClock, NotebookPen, Trash2 } from "lucide-react";
import { limparRegistros, useDados } from "@/lib/acoes";
import {
  GRUPOS_MUSCULARES,
  type GrupoMuscular,
  type RegistroTreino,
} from "@/lib/dominio/constantes";
import { NOMES_MESES } from "@/lib/dominio/datas";
import { autenticacaoConfigurada } from "@/lib/auth/config";
import { Cabecalho, corGrupo } from "@/components/ui-colafit";
import { ItemHistorico } from "@/components/ItemHistorico";
import { SecaoBackup } from "@/components/SecaoBackup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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

const plural = (n: number, singular: string, pluralForma: string) =>
  `${n} ${n === 1 ? singular : pluralForma}`;

/** Agrupa registros (já ordenados do mais recente ao mais antigo) por "AAAA-MM". */
function agruparPorMes(lista: RegistroTreino[]) {
  const grupos = new Map<string, RegistroTreino[]>();
  for (const r of lista) {
    const chave = r.data.slice(0, 7);
    grupos.set(chave, [...(grupos.get(chave) ?? []), r]);
  }
  return [...grupos.entries()].map(([chave, itens]) => {
    const [ano = "", mes = "1"] = chave.split("-");
    return { chave, titulo: `${NOMES_MESES[Number(mes) - 1]} ${ano}`, itens };
  });
}

function PaginaHistorico() {
  const { registros_treino, pronto } = useDados();
  const [filtro, setFiltro] = useState<GrupoMuscular | null>(null);

  const lista = useMemo(
    () => [...registros_treino].sort((a, b) => b.data.localeCompare(a.data)),
    [registros_treino],
  );
  const gruposPresentes = GRUPOS_MUSCULARES.filter((g) =>
    lista.some((r) => r.grupos_musculares.includes(g)),
  );
  // Se o último treino do grupo filtrado for excluído, o filtro deixa de existir.
  const filtroAtivo = filtro && gruposPresentes.includes(filtro) ? filtro : null;
  const filtrada = filtroAtivo
    ? lista.filter((r) => r.grupos_musculares.includes(filtroAtivo))
    : lista;
  const meses = useMemo(() => agruparPorMes(filtrada), [filtrada]);

  const subtitulo = !pronto
    ? " "
    : filtroAtivo
      ? `${plural(filtrada.length, "treino", "treinos")} de ${filtroAtivo}`
      : plural(lista.length, "treino registrado", "treinos registrados");

  return (
    <>
      <Cabecalho
        contexto="Seu caminho até aqui"
        titulo="Histórico de treinos."
        subtitulo={subtitulo}
      />

      {gruposPresentes.length > 1 && (
        <div
          className="mb-6 flex flex-wrap gap-2 px-5 sm:px-6"
          role="group"
          aria-label="Filtrar por grupo muscular"
        >
          <button
            type="button"
            className={`btn btn-sm shrink-0 ${filtroAtivo ? "btn-secundario" : "btn-primario"}`}
            aria-pressed={!filtroAtivo}
            onClick={() => setFiltro(null)}
          >
            Todos
          </button>
          {gruposPresentes.map((g) => (
            <button
              key={g}
              type="button"
              className={`btn btn-sm shrink-0 gap-1.5 ${filtroAtivo === g ? "btn-primario" : "btn-secundario"}`}
              aria-pressed={filtroAtivo === g}
              onClick={() => setFiltro(filtroAtivo === g ? null : g)}
            >
              <span className="size-2 rounded-full" style={{ background: corGrupo(g) }} />
              {g}
            </button>
          ))}
        </div>
      )}

      <main className="pagina-conteudo">
        {pronto && !lista.length && (
          <div className="cartao space-y-4 py-9 text-center">
            <NotebookPen className="mx-auto size-8 text-primary" strokeWidth={1.5} aria-hidden />
            <h2 className="text-3xl font-bold">Seu primeiro capítulo.</h2>
            <p className="text-sm text-muted-foreground">
              Nenhum registro ainda. Adicione seu primeiro treino.
            </p>
            <Link to="/planejar" search={{ modo: "treino" }} className="btn btn-primario">
              Registrar primeiro treino
            </Link>
          </div>
        )}

        {meses.map(({ chave, titulo, itens }) => (
          <section key={chave} aria-label={titulo} className="mb-2">
            <h2 className="sticky top-0 z-10 mb-3 flex items-baseline justify-between bg-background/95 py-3 text-2xl font-bold backdrop-blur-md">
              {titulo}
              <span className="font-mono text-xs font-normal normal-case">
                {plural(itens.length, "treino", "treinos")}
              </span>
            </h2>
            <div className="space-y-3">
              {itens.map((r) => (
                <ItemHistorico key={r.id} registro={r} />
              ))}
            </div>
          </section>
        ))}

        {pronto && autenticacaoConfigurada() && (
          <Link to="/registro" className="btn btn-secundario mt-6 w-full">
            <FileClock className="size-4" aria-hidden /> Registro de alterações
          </Link>
        )}

        {pronto && <SecaoBackup />}

        {lista.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button type="button" className="btn btn-fantasma mt-6 w-full text-destructive">
                <Trash2 className="size-4" aria-hidden /> Limpar todo o histórico
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Apagar todo o histórico?</AlertDialogTitle>
                <AlertDialogDescription>
                  {plural(lista.length, "treino será apagado", "treinos serão apagados")} de forma
                  irreversível. Seus modelos e o ciclo semanal continuam salvos.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2 sm:gap-0">
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => void limparRegistros()}
                >
                  Apagar tudo
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </main>
    </>
  );
}
