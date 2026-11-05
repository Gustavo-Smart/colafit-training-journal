import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CartaoMascote } from "../mascote/CartaoMascote";

afterEach(cleanup);

// 2026-10-22 é quinta-feira; a semana atual começa na segunda 2026-10-19.
const HOJE = "2026-10-22";
const reg = (...datas: string[]) => datas.map((data) => ({ data }));

describe("CartaoMascote", () => {
  it("convida a registrar o primeiro treino quando não há histórico", () => {
    render(<CartaoMascote registros={[]} hoje={HOJE} />);
    expect(screen.getByRole("heading", { name: "Capivarinha" })).toBeInTheDocument();
    expect(screen.getByText(/Registre o primeiro treino/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progresso para Capivara" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });

  it("mostra a sequência, os dias da semana e as chamas", () => {
    render(
      <CartaoMascote
        registros={reg("2026-10-20", "2026-10-13", "2026-10-06", "2026-09-29")}
        hoje={HOJE}
      />,
    );
    expect(screen.getByText("4 semanas")).toBeInTheDocument();
    expect(screen.getByText(/Em chamas/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "terça: treinou" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "segunda: sem treino" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Capivarão: Capivarinha, em chamas/ }),
    ).toBeInTheDocument();
  });

  it("avisa que o Capivarão secou e perdeu uma forma", () => {
    const antigos = Array.from(
      { length: 20 },
      (_, i) => `2026-08-${String(i + 1).padStart(2, "0")}`,
    );
    render(<CartaoMascote registros={reg(...antigos)} hoje={HOJE} />);
    expect(screen.getByRole("heading", { name: "Capivarinha" })).toBeInTheDocument();
    expect(screen.getByText(/O Capivarão secou/)).toBeInTheDocument();
    expect(screen.getByText("Forma 1/3 · Seco")).toBeInTheDocument();
  });
});
