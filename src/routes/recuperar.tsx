import { createFileRoute, Link } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { CampoTexto, CartaoAuth } from "@/components/auth/CartaoAuth";
import { Mensagem, type Msg } from "@/components/Mensagem";
import { obterServicoAuth } from "@/lib/auth/sessao";
import { validarRecuperacao, type ErrosDeCampo } from "@/lib/auth/validacao";

export const Route = createFileRoute("/recuperar")({
  head: () => ({
    meta: [{ title: "Recuperar senha — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaRecuperar,
});

function PaginaRecuperar() {
  const [email, setEmail] = useState("");
  const [erros, setErros] = useState<ErrosDeCampo>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setMsg(null);
    const validacao = validarRecuperacao({ email });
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
      const resultado = await servico.recuperarSenha(validacao.dados.email);
      if (resultado.ok) setEnviado(true);
      else setMsg({ tipo: "erro", texto: resultado.erro });
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <CartaoAuth titulo="Confira seu e-mail.">
        <div className="cartao space-y-4 text-center">
          <MailCheck aria-hidden className="mx-auto size-8 text-primary" strokeWidth={1.5} />
          {/* Mesma resposta exista ou não a conta: não revela quem tem cadastro. */}
          <p className="text-sm leading-relaxed text-muted-foreground">
            Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. Ele
            vale por pouco tempo. Olhe também o spam.
          </p>
          <Link to="/entrar" className="btn btn-secundario w-full">
            Voltar para entrar
          </Link>
        </div>
      </CartaoAuth>
    );
  }

  return (
    <CartaoAuth
      titulo="Esqueceu a senha?"
      subtitulo="Informe seu e-mail e enviaremos um link para criar uma nova."
    >
      <form onSubmit={enviar} noValidate className="space-y-4">
        <CampoTexto
          rotulo="E-mail"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          erro={erros.email}
        />
        <Mensagem msg={msg} onFechar={() => setMsg(null)} />
        <button type="submit" className="btn btn-primario w-full" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar link"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/entrar" className="text-muted-foreground underline underline-offset-4">
          Voltar para entrar
        </Link>
      </p>
    </CartaoAuth>
  );
}
