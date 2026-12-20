import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StatusSessao } from "@/lib/auth/sessao";
import { GuardaAutenticacao } from "./GuardaAutenticacao";

const navegar = vi.fn();
let status: StatusSessao = "anonimo";
let local = { pathname: "/historico", searchStr: "" };

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navegar,
  useRouterState: ({ select }: { select: (s: { location: typeof local }) => unknown }) =>
    select({ location: local }),
}));

vi.mock("@/lib/auth/sessao", () => ({
  useSessao: () => ({ status, email: null, recuperandoSenha: false }),
  iniciarSessao: () => Promise.resolve(),
}));

beforeEach(() => {
  navegar.mockClear();
  status = "anonimo";
  local = { pathname: "/historico", searchStr: "" };
});

describe("GuardaAutenticacao", () => {
  it("sem login, não mostra o conteúdo e manda para /entrar guardando o destino", () => {
    render(
      <GuardaAutenticacao>
        <p>dados do treino</p>
      </GuardaAutenticacao>,
    );
    expect(screen.queryByText("dados do treino")).not.toBeInTheDocument();
    expect(navegar).toHaveBeenCalledWith({
      to: "/entrar",
      search: { redirecionar: "/historico" },
      replace: true,
    });
  });

  it("o registro de alterações também exige login", () => {
    local = { pathname: "/registro", searchStr: "" };
    render(
      <GuardaAutenticacao>
        <p>registro</p>
      </GuardaAutenticacao>,
    );
    expect(screen.queryByText("registro")).not.toBeInTheDocument();
    expect(navegar).toHaveBeenCalledWith(
      expect.objectContaining({ search: { redirecionar: "/registro" } }),
    );
  });

  it("com login, mostra o conteúdo", () => {
    status = "autenticado";
    render(
      <GuardaAutenticacao>
        <p>dados do treino</p>
      </GuardaAutenticacao>,
    );
    expect(screen.getByText("dados do treino")).toBeInTheDocument();
    expect(navegar).not.toHaveBeenCalled();
  });

  it("enquanto lê a sessão, não mostra o conteúdo nem redireciona", () => {
    status = "carregando";
    render(
      <GuardaAutenticacao>
        <p>dados do treino</p>
      </GuardaAutenticacao>,
    );
    expect(screen.queryByText("dados do treino")).not.toBeInTheDocument();
    expect(navegar).not.toHaveBeenCalled();
  });
});
