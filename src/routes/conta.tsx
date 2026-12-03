import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { KeyRound, LogOut } from "lucide-react";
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

export const Route = createFileRoute("/conta")({
  head: () => ({
    meta: [{ title: "Minha conta — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaConta,
});

function PaginaConta() {
  const { status, email } = useSessao();
  const navigate = useNavigate();

  const sair = async () => {
    const servico = await obterServicoAuth();
    const resultado = await servico?.sair();
    if (resultado && !resultado.ok) {
      toast.error(resultado.erro);
      return;
    }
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

        <Link to="/redefinir" className="btn btn-secundario w-full">
          <KeyRound aria-hidden className="size-4" /> Alterar senha
        </Link>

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
                Seus treinos continuam salvos neste aparelho. Para voltar ao app você vai precisar
                entrar de novo.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0">
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => void sair()}>Sair</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </>
  );
}
