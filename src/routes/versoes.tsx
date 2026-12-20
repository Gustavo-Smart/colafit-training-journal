import { createFileRoute, Link } from "@tanstack/react-router";
import { GitCommitHorizontal, Tag } from "lucide-react";

import { Cabecalho } from "@/components/ui-colafit";
import { VERSAO_ATUAL, VERSOES } from "@/lib/versoes";

export const Route = createFileRoute("/versoes")({
  head: () => ({
    meta: [{ title: "Versões — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaVersoes,
});

function PaginaVersoes() {
  return (
    <>
      <Cabecalho
        contexto="Para onde o sistema pode voltar"
        titulo="Versões."
        subtitulo={`Você está na ${VERSAO_ATUAL.versao} (${VERSAO_ATUAL.nome}). Voltar uma versão desfaz o código do app; seus treinos não mudam. Para eles existem o backup e o registro de alterações.`}
      />
      <main className="pagina-conteudo space-y-3">
        <ol className="space-y-3" aria-label="Versões do sistema">
          {VERSOES.map((v) => (
            <li
              key={v.versao}
              className="cartao space-y-2 p-4"
              aria-current={v === VERSAO_ATUAL ? "true" : undefined}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Tag aria-hidden className="size-4 text-primary" />
                <span className="font-mono text-sm font-semibold">{v.versao}</span>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary">
                  {v.nome}
                </span>
                {v === VERSAO_ATUAL && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px]">
                    atual
                  </span>
                )}
                {v.pontoDeRetorno && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px]">
                    ponto de retorno
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed">{v.resumo}</p>
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                {v.data.split("-").reverse().join("/")}
                <GitCommitHorizontal aria-hidden className="size-3.5" />
                {v.commit ?? "commit a marcar"}
              </p>
            </li>
          ))}
        </ol>
        <Link to="/conta" className="btn btn-fantasma w-full">
          Voltar para Minha conta
        </Link>
      </main>
    </>
  );
}
