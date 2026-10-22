import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formularioVazio, type EstadoFormulario } from "@/lib/formulario";
import { FormularioTreino } from "../FormularioTreino";
import type { Msg } from "../Mensagem";

// Substitui a gravação por uma promessa controlada para observar o estado de pendência.
const mocks = vi.hoisted(() => ({ salvarRegistro: vi.fn(), salvarModelo: vi.fn() }));
vi.mock("@/lib/acoes", () => mocks);

afterEach(cleanup);

function Host() {
  const [valor, setValor] = useState<EstadoFormulario>({
    ...formularioVazio("2026-10-22"),
    exercicios: [{ nome: "Supino", series: "4", repeticoes: "10" }],
  });
  const [msg, setMsg] = useState<Msg>(null);
  return (
    <FormularioTreino
      valor={valor}
      onChange={(p) => setValor((f) => ({ ...f, ...p }))}
      editando={null}
      modelos={[]}
      mensagem={msg}
      onMensagem={setMsg}
      onSalvo={() => {}}
      onCancelarEdicao={() => {}}
    />
  );
}

describe("FormularioTreino — estado pendente", () => {
  it("bloqueia salvar, salvar como modelo e sugestão enquanto grava, e libera ao terminar", async () => {
    let concluir: (r: { ok: boolean }) => void = () => {};
    mocks.salvarRegistro.mockReturnValue(new Promise((resolve) => (concluir = resolve)));

    render(<Host />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Salvar registro/ }));
    });

    expect(screen.getByRole("button", { name: /Salvar registro/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Salvar como modelo/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Gerar treino sugerido/ })).toBeDisabled();

    await act(async () => concluir({ ok: true }));

    expect(screen.getByRole("button", { name: /Salvar registro/ })).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("Treino de 22/10/2026 salvo.");
    expect(mocks.salvarRegistro).toHaveBeenCalledOnce();
  });
});
