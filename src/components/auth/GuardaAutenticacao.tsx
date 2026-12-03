import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { caminhoInterno, ehRotaDeAutenticacao } from "@/lib/auth/caminho";
import { iniciarSessao, useSessao } from "@/lib/auth/sessao";

/** Telas que só fazem sentido para quem ainda não entrou. */
const SOMENTE_VISITANTE = ["/entrar", "/recuperar"];

function Abertura() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando"
      className="flex min-h-dvh items-center justify-center"
    >
      <span className="font-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em]">
        colafit<span className="text-primary">.</span>
      </span>
    </div>
  );
}

/**
 * Protege o app: sem sessão, qualquer tela (menos as de autenticação) leva a /entrar e
 * volta ao destino original depois do login. Com o login desativado (sem Supabase
 * configurado) não faz nada. A proteção vale para a navegação; os dados continuam no aparelho.
 */
export function GuardaAutenticacao({ children }: { children: ReactNode }) {
  const { status } = useSessao();
  const navigate = useNavigate();
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });

  useEffect(() => {
    void iniciarSessao();
  }, []);

  const visitante = SOMENTE_VISITANTE.includes(pathname);
  const precisaIrParaEntrar = status === "anonimo" && !ehRotaDeAutenticacao(pathname);
  const precisaIrParaInicio = status === "autenticado" && visitante;

  useEffect(() => {
    if (precisaIrParaEntrar) {
      void navigate({
        to: "/entrar",
        search: { redirecionar: caminhoInterno(`${pathname}${searchStr}`) },
        replace: true,
      });
    } else if (precisaIrParaInicio) {
      void navigate({ to: "/", replace: true });
    }
  }, [precisaIrParaEntrar, precisaIrParaInicio, navigate, pathname, searchStr]);

  if (status === "carregando" || precisaIrParaEntrar || precisaIrParaInicio) return <Abertura />;
  return <>{children}</>;
}
