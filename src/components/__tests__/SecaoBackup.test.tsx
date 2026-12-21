import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useStatusNuvem } from "@/lib/nuvem/sincronizacao";
import { SecaoBackup } from "../SecaoBackup";

vi.mock("@/lib/nuvem/sincronizacao", () => ({ useStatusNuvem: vi.fn() }));

beforeEach(() => {
  window.localStorage.removeItem("colafit:ultimo-backup");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SecaoBackup — textos conforme a nuvem", () => {
  it("com tudo sincronizado, apresenta o arquivo como uma cópia extra fora do sistema", async () => {
    vi.mocked(useStatusNuvem).mockReturnValue({
      fase: "ok",
      ultima: "2026-12-21T12:00:00.000Z",
      pendentes: 0,
    });
    render(<SecaoBackup />);

    expect(screen.getByText(/Seus treinos estão na nuvem, na sua conta/)).toBeInTheDocument();
    expect(screen.queryByText(/só neste aparelho/)).not.toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Seus treinos estão na nuvem. Faça também um backup em arquivo e guarde fora do sistema (o ideal é a cada 7 dias).",
    );
    expect(
      screen.queryByText("Você ainda não fez backup. Exporte um agora e guarde fora do aparelho."),
    ).not.toBeInTheDocument();
  });

  it("sem login, mantém o aviso de armazenamento somente neste aparelho", async () => {
    vi.mocked(useStatusNuvem).mockReturnValue({ fase: "inativa", ultima: null, pendentes: 0 });
    render(<SecaoBackup />);

    expect(screen.getByText(/Seus treinos ficam salvos só neste aparelho/)).toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Você ainda não fez backup. Exporte um agora e guarde fora do aparelho.",
    );
    expect(screen.queryByText(/cópia extra para guardar fora do sistema/)).not.toBeInTheDocument();
  });
});
