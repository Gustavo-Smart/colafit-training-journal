import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePenLine, FilePlus2, FileX2, History, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Cabecalho } from "@/components/ui-colafit";
import { autenticacaoConfigurada } from "@/lib/auth/config";
import { useSessao } from "@/lib/auth/sessao";
import { filtrarAlteracoes, formatarMomento, type FiltroRegistro } from "@/lib/nuvem/apresentacao";
import { listarAlteracoes, type AlteracaoRegistrada } from "@/lib/nuvem/repositorio";

export const Route = createFileRoute("/registro")({
  head: () => ({
    meta: [{ title: "Registro de alterações — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaRegistro,
});

const ROTULOS: Record<AlteracaoRegistrada["operacao"], { verbo: string; Icone: LucideIcon }> = {
  INSERT: { verbo: "Criou", Icone: FilePlus2 },
  UPDATE: { verbo: "Alterou", Icone: FilePenLine },
  DELETE: { verbo: "Apagou", Icone: FileX2 },
};

type Carga =
  | { fase: "carregando" }
  | { fase: "erro"; texto: string }
  | { fase: "ok"; lista: AlteracaoRegistrada[] };

function PaginaRegistro() {
  const { status, email } = useSessao();
  const [carga, setCarga] = useState<Carga>({ fase: "carregando" });
  const [filtro, setFiltro] = useState<FiltroRegistro>("todas");

  const carregar = useCallback(async () => {
    setCarga({ fase: "carregando" });
    if (!navigator.onLine) {
      setCarga({
        fase: "erro",
        texto: "Sem internet. O registro fica na nuvem e abre quando a conexão voltar.",
      });
      return;
    }
    try {
      const { obterClienteSupabase } = await import("@/lib/auth/cliente");
      const cliente = await obterClienteSupabase();
      if (!cliente) return;
      setCarga({ fase: "ok", lista: await listarAlteracoes(cliente) });
    } catch (erro) {
      console.error("[colafit] falha ao ler o registro de alterações", erro);
      setCarga({
        fase: "erro",
        texto: "Não foi possível carregar o registro agora. Tente de novo.",
      });
    }
  }, []);

  useEffect(() => {
    if (status === "autenticado") void carregar();
  }, [status, carregar]);

  const lista = carga.fase === "ok" ? filtrarAlteracoes(carga.lista, filtro) : [];
  const disponivel = autenticacaoConfigurada();

  return (
    <>
      <Cabecalho
        contexto="Quem mudou o quê, e quando"
        titulo="Registro de alterações."
        subtitulo="Toda criação, mudança e exclusão de treinos, modelos e ciclo fica anotada aqui. Só você vê, e ninguém apaga."
      />
      <main className="pagina-conteudo space-y-4">
        {!disponivel && (
          <p className="cartao text-sm text-muted-foreground">
            O registro de alterações usa a nuvem e só existe com o login ativado.
          </p>
        )}

        {disponivel && (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar o registro">
              {(
                [
                  ["todas", "Tudo"],
                  ["alteracoes", "Criações e mudanças"],
                  ["exclusoes", "Exclusões"],
                ] as const
              ).map(([valor, rotulo]) => (
                <button
                  key={valor}
                  type="button"
                  className={`btn btn-sm shrink-0 ${filtro === valor ? "btn-primario" : "btn-secundario"}`}
                  aria-pressed={filtro === valor}
                  onClick={() => setFiltro(valor)}
                >
                  {rotulo}
                </button>
              ))}
            </div>

            {carga.fase === "carregando" && (
              <p role="status" className="cartao text-sm text-muted-foreground">
                Carregando o registro…
              </p>
            )}

            {carga.fase === "erro" && (
              <div role="alert" className="cartao space-y-3 text-sm">
                <p>{carga.texto}</p>
                <button
                  type="button"
                  className="btn btn-secundario btn-sm"
                  onClick={() => void carregar()}
                >
                  Tentar de novo
                </button>
              </div>
            )}

            {carga.fase === "ok" && !lista.length && (
              <div className="cartao space-y-2 py-8 text-center">
                <History className="mx-auto size-8 text-primary" strokeWidth={1.5} aria-hidden />
                <p className="text-sm text-muted-foreground">
                  {carga.lista.length
                    ? "Nada neste filtro."
                    : "Nada registrado ainda. Salve ou apague um treino e ele aparece aqui."}
                </p>
              </div>
            )}

            <ol className="space-y-2" aria-label="Alterações registradas">
              {lista.map((a) => {
                const { verbo, Icone } = ROTULOS[a.operacao];
                return (
                  <li key={a.id} className="cartao flex items-start gap-3 p-4">
                    <Icone
                      aria-hidden
                      className={`mt-0.5 size-5 shrink-0 ${a.operacao === "DELETE" ? "text-destructive" : "text-primary"}`}
                      strokeWidth={1.7}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold">
                        {verbo}: {a.resumo}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {formatarMomento(a.feito_em)} · por {email ?? "você"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}

        <Link to="/conta" className="btn btn-fantasma w-full">
          Voltar para Minha conta
        </Link>
      </main>
    </>
  );
}
