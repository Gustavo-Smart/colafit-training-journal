import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { CampoSenha, CampoTexto, CartaoAuth } from "@/components/auth/CartaoAuth";
import { Mensagem, type Msg } from "@/components/Mensagem";
import { caminhoInterno } from "@/lib/auth/caminho";
import { obterServicoAuth } from "@/lib/auth/sessao";
import { validarCadastro, validarLogin, type ErrosDeCampo } from "@/lib/auth/validacao";

type Modo = "entrar" | "cadastrar";

interface Busca {
  redirecionar?: string;
  modo?: Modo;
}

export const Route = createFileRoute("/entrar")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const busca: Busca = {};
    const destino = caminhoInterno(s["redirecionar"], "");
    if (destino) busca.redirecionar = destino;
    if (s["modo"] === "cadastrar") busca.modo = "cadastrar";
    return busca;
  },
  head: () => ({
    meta: [{ title: "Entrar — ColaFit" }, { name: "robots", content: "noindex" }],
  }),
  component: PaginaEntrar,
});

function PaginaEntrar() {
  const { redirecionar, modo: modoInicial } = Route.useSearch();
  const navigate = useNavigate();
  const [modo, setModo] = useState<Modo>(modoInicial ?? "entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erros, setErros] = useState<ErrosDeCampo>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [enviando, setEnviando] = useState(false);
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false);

  const trocarModo = (novo: Modo) => {
    setModo(novo);
    setErros({});
    setMsg(null);
    setConfirmacao("");
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setMsg(null);

    const validacao =
      modo === "entrar"
        ? validarLogin({ email, senha })
        : validarCadastro({ email, senha, confirmacao });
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
      const dados = validacao.dados;
      const resultado =
        modo === "entrar"
          ? await servico.entrar(dados.email, dados.senha)
          : await servico.cadastrar(dados.email, dados.senha);
      if (!resultado.ok) {
        setMsg({ tipo: "erro", texto: resultado.erro });
        return;
      }
      if (modo === "cadastrar" && resultado.precisaConfirmar) {
        setAguardandoConfirmacao(true);
        return;
      }
      // Os dados estão na tela até aqui; limpar a senha da memória do componente.
      setSenha("");
      setConfirmacao("");
      void navigate({ to: caminhoInterno(redirecionar), replace: true });
    } finally {
      setEnviando(false);
    }
  };

  if (aguardandoConfirmacao) {
    return (
      <CartaoAuth titulo="Confira seu e-mail.">
        <div className="cartao space-y-4 text-center">
          <MailCheck aria-hidden className="mx-auto size-8 text-primary" strokeWidth={1.5} />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Se este e-mail ainda não tem conta, enviamos um link de confirmação para ele. Abra o
            link e depois volte para entrar. Se não encontrar, olhe também o spam.
          </p>
          <button
            type="button"
            className="btn btn-secundario w-full"
            onClick={() => {
              setAguardandoConfirmacao(false);
              trocarModo("entrar");
            }}
          >
            Já confirmei, quero entrar
          </button>
        </div>
      </CartaoAuth>
    );
  }

  const cadastrando = modo === "cadastrar";

  return (
    <CartaoAuth
      titulo={cadastrando ? "Crie sua conta." : "Bem-vindo de volta."}
      subtitulo={
        cadastrando
          ? "Use um e-mail que você acessa: enviamos um link para confirmar."
          : "Entre para continuar seu diário de treino."
      }
    >
      <div
        role="group"
        aria-label="Escolha entre entrar e criar conta"
        className="mb-6 grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          className={`btn btn-sm ${cadastrando ? "btn-secundario" : "btn-primario"}`}
          aria-pressed={!cadastrando}
          onClick={() => trocarModo("entrar")}
        >
          Entrar
        </button>
        <button
          type="button"
          className={`btn btn-sm ${cadastrando ? "btn-primario" : "btn-secundario"}`}
          aria-pressed={cadastrando}
          onClick={() => trocarModo("cadastrar")}
        >
          Criar conta
        </button>
      </div>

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
        <CampoSenha
          rotulo="Senha"
          name="senha"
          autoComplete={cadastrando ? "new-password" : "current-password"}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          erro={erros.senha}
        />
        {cadastrando && (
          <CampoSenha
            rotulo="Repita a senha"
            name="confirmacao"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            erro={erros.confirmacao}
          />
        )}

        <Mensagem msg={msg} onFechar={() => setMsg(null)} />

        <button type="submit" className="btn btn-primario w-full" disabled={enviando}>
          {enviando ? "Aguarde…" : cadastrando ? "Criar conta" : "Entrar"}
        </button>
      </form>

      {!cadastrando && (
        <p className="mt-6 text-center text-sm">
          <Link to="/recuperar" className="text-muted-foreground underline underline-offset-4">
            Esqueci minha senha
          </Link>
        </p>
      )}
    </CartaoAuth>
  );
}
