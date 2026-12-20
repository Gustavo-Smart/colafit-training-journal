import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CloudOff, GitBranch, History, KeyRound, LogOut, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Cabecalho } from "@/components/ui-colafit";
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
import { obterServicoAuth, useSessao } from "@/lib/auth/sessao";
import { DADOS_PESSOAIS } from "@/lib/governanca";
import { descreverStatus } from "@/lib/nuvem/apresentacao";
import {
  excluirContaEDados,
  prepararSaida,
  sincronizarAgora,
  useStatusNuvem,
} from "@/lib/nuvem/sincronizacao";
import { VERSAO_ATUAL } from "@/lib/versoes";

export const Route = createFileRoute("/conta")({
  head: () => ({
    meta: [{ title: "Minha conta — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaConta,
});

function PaginaConta() {
  const { status, email } = useSessao();
  const nuvem = useStatusNuvem();
  const navigate = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const nuvemAtiva = status !== "desativado";

  const sair = async () => {
    // Sobe o que falta e tira a cópia local: o próximo a usar o aparelho não vê estes treinos.
    const { limpou } = await prepararSaida();
    const servico = await obterServicoAuth();
    const resultado = await servico?.sair();
    if (resultado && !resultado.ok) {
      toast.error(resultado.erro);
      return;
    }
    if (!limpou) {
      toast.message(
        "Algumas alterações ainda não subiram. Elas ficam neste aparelho até você entrar de novo.",
      );
    }
    void navigate({ to: "/entrar", replace: true });
  };

  const sincronizar = async () => {
    const r = await sincronizarAgora(true);
    if (r.ok) toast.success("Tudo sincronizado.");
    else toast.error(r.erro);
  };

  const excluirConta = async () => {
    setExcluindo(true);
    const r = await excluirContaEDados();
    setExcluindo(false);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    toast.success("Sua conta e seus dados foram excluídos.");
    void navigate({ to: "/entrar", replace: true });
  };

  return (
    <>
      <Cabecalho contexto="Seu acesso" titulo="Minha conta." />
      <main className="pagina-conteudo space-y-4">
        <section className="cartao space-y-1" aria-label="Dados da conta">
          <p className="rotulo !mb-0">E-mail</p>
          <p className="break-all text-base font-semibold">
            {status === "autenticado" ? (email ?? "Sem e-mail cadastrado") : "—"}
          </p>
        </section>

        {nuvemAtiva && (
          <section className="cartao space-y-3" aria-labelledby="titulo-nuvem">
            <h2 id="titulo-nuvem" className="text-xl font-bold">
              Nuvem
            </h2>
            <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
              {nuvem.fase === "offline" && (
                <CloudOff aria-hidden className="mt-0.5 size-4 shrink-0" />
              )}
              {descreverStatus(nuvem)}
            </p>
            <button
              type="button"
              className="btn btn-secundario w-full"
              disabled={nuvem.fase === "sincronizando"}
              onClick={() => void sincronizar()}
            >
              <RefreshCw aria-hidden className="size-4" /> Sincronizar agora
            </button>
          </section>
        )}

        <Link to="/registro" className="btn btn-secundario w-full">
          <History aria-hidden className="size-4" /> Registro de alterações
        </Link>
        <Link to="/versoes" className="btn btn-secundario w-full">
          <GitBranch aria-hidden className="size-4" /> Versões ({VERSAO_ATUAL.versao})
        </Link>
        <Link to="/redefinir" className="btn btn-secundario w-full">
          <KeyRound aria-hidden className="size-4" /> Alterar senha
        </Link>

        <section className="cartao space-y-3" aria-labelledby="titulo-dados">
          <div>
            <h2 id="titulo-dados" className="text-xl font-bold">
              Seus dados pessoais
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              É tudo o que o ColaFit guarda sobre você, para que serve e quem enxerga.
            </p>
          </div>
          <ul className="space-y-3">
            {DADOS_PESSOAIS.map((d) => (
              <li
                key={d.dado}
                className="space-y-0.5 border-t pt-3 text-sm first:border-t-0 first:pt-0"
              >
                <p className="font-semibold">
                  {d.dado}
                  {d.sensivel && (
                    <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-normal">
                      sensível
                    </span>
                  )}
                </p>
                <p className="text-muted-foreground">{d.paraQue}</p>
                <p className="font-mono text-[11px] text-muted-foreground">Quem vê: {d.quemVe}</p>
              </li>
            ))}
          </ul>
        </section>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button type="button" className="btn btn-fantasma w-full text-destructive">
              <LogOut aria-hidden className="size-4" /> Sair da conta
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Sair da conta?</AlertDialogTitle>
              <AlertDialogDescription>
                Seus treinos ficam guardados na nuvem e voltam quando você entrar de novo. Este
                aparelho esquece os treinos ao sair.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0">
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => void sair()}>Sair</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {nuvemAtiva && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                className="btn btn-fantasma w-full text-destructive"
                disabled={excluindo}
              >
                <Trash2 aria-hidden className="size-4" /> Excluir minha conta e meus dados
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir conta e dados?</AlertDialogTitle>
                <AlertDialogDescription>
                  Apaga para sempre seu e-mail, seus treinos, modelos, ciclo e o registro de
                  alterações. Não dá para desfazer. Se quiser uma cópia, exporte um backup em
                  Histórico antes.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2 sm:gap-0">
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => void excluirConta()}
                >
                  Excluir tudo
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </main>
    </>
  );
}
