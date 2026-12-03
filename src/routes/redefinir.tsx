import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CampoSenha, CartaoAuth } from "@/components/auth/CartaoAuth";
import { Mensagem, type Msg } from "@/components/Mensagem";
import { obterServicoAuth, useSessao } from "@/lib/auth/sessao";
import { validarRedefinicao, type ErrosDeCampo } from "@/lib/auth/validacao";

export const Route = createFileRoute("/redefinir")({
  head: () => ({
    meta: [{ title: "Nova senha — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaRedefinir,
});

/** Serve ao link "esqueci a senha" (sessão de recuperação) e a quem já está logado e quer trocar. */
function PaginaRedefinir() {
  const { status } = useSessao();
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erros, setErros] = useState<ErrosDeCampo>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setMsg(null);
    const validacao = validarRedefinicao({ senha, confirmacao });
    if (!validacao.ok) {
      setErros(validacao.erros);
      return;
    }
    setErros({});

    setEnviando(true);
    try {
      const servico = await obterServicoAuth();
      if (!servico) {
        setMsg({ tipo: "erro", texto: "O login não está configurado neste ambiente." });
        return;
      }
      const resultado = await servico.atualizarSenha(validacao.dados.senha);
      if (!resultado.ok) {
        setMsg({ tipo: "erro", texto: resultado.erro });
        return;
      }
      setSenha("");
      setConfirmacao("");
      toast.success("Senha atualizada.");
      void navigate({ to: "/", replace: true });
    } finally {
      setEnviando(false);
    }
  };

  // Sem sessão não há o que redefinir: o link venceu, já foi usado ou a página foi aberta direto.
  if (status !== "autenticado") {
    return (
      <CartaoAuth titulo="Link inválido.">
        <div className="cartao space-y-4 text-center">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Este link expirou ou já foi usado. Peça um novo para criar sua senha.
          </p>
          <Link to="/recuperar" className="btn btn-primario w-full">
            Pedir novo link
          </Link>
        </div>
      </CartaoAuth>
    );
  }

  return (
    <CartaoAuth titulo="Crie uma nova senha." subtitulo={`Use pelo menos 8 caracteres.`}>
      <form onSubmit={enviar} noValidate className="space-y-4">
        <CampoSenha
          rotulo="Nova senha"
          name="senha"
          autoComplete="new-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          erro={erros.senha}
        />
        <CampoSenha
          rotulo="Repita a nova senha"
          name="confirmacao"
          autoComplete="new-password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          erro={erros.confirmacao}
        />
        <Mensagem msg={msg} onFechar={() => setMsg(null)} />
        <button type="submit" className="btn btn-primario w-full" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar nova senha"}
        </button>
      </form>
    </CartaoAuth>
  );
}
