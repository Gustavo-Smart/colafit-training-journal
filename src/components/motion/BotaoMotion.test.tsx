import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BotaoMotion } from "./BotaoMotion";

// O visualizador usa WebGL (indisponível no jsdom): o teste só cobre o botão e o drawer.
vi.mock("./VisualizadorMotion", () => ({
  default: ({ motion }: { motion: { id: string } }) => <div data-testid="cena">{motion.id}</div>,
}));

describe("BotaoMotion", () => {
  it("variante resumo: mostra o botão para exercícios reconhecidos", () => {
    render(<BotaoMotion nome="Supino reto" variante="resumo" />);
    expect(screen.getByRole("button", { name: "Ver movimento de Supino reto" })).toBeEnabled();
  });

  it("variante resumo: não renderiza nada para exercícios sem animação", () => {
    const { container } = render(<BotaoMotion nome="Exercício inventado xyz" variante="resumo" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("variante resumo: reserva o espaço do ícone quando pedido (alinhamento da lista)", () => {
    const { container } = render(
      <BotaoMotion nome="Exercício inventado xyz" variante="resumo" reservarEspaco />,
    );
    expect(container.querySelector("span[aria-hidden]")).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("variante campo: fica desabilitado enquanto o nome não corresponde a um exercício", () => {
    const { rerender } = render(<BotaoMotion nome="" variante="campo" />);
    expect(screen.getByRole("button")).toBeDisabled();
    rerender(<BotaoMotion nome="Agachamento livre" variante="campo" />);
    expect(
      screen.getByRole("button", { name: "Ver movimento de Agachamento livre" }),
    ).toBeEnabled();
  });

  it("abre o drawer com título, músculos, dica e a cena do motion certo", async () => {
    render(<BotaoMotion nome="Remada curvada" variante="resumo" detalhe="4 × 10-12" />);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ver movimento de Remada curvada" }));

    const dialogo = await screen.findByRole("dialog");
    expect(dialogo).toHaveTextContent("Remada curvada");
    expect(dialogo).toHaveTextContent("4 × 10-12");
    expect(dialogo).toHaveTextContent("Músculos trabalhados");
    expect(dialogo).toHaveTextContent("Dorsais");
    expect(dialogo).toHaveTextContent("Dica de execução");
    expect(await screen.findByTestId("cena")).toHaveTextContent("remada-curvada");
  });
});
