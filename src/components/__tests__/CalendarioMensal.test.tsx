import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RegistroTreino } from "@/lib/dominio/constantes";
import { CalendarioMensal } from "../CalendarioMensal";

afterEach(cleanup);

const registro = (data: string, grupos: RegistroTreino["grupos_musculares"]): RegistroTreino => ({
  id: data,
  data,
  grupos_musculares: grupos,
  foco: "geral",
  exercicios: [{ nome: "X", series: "3", repeticoes: "10" }],
  observacoes: "",
  criado_em: data,
  atualizado_em: data,
});

const montar = (onSelecionar = vi.fn(), selecionado = "2026-10-22") => {
  render(
    <CalendarioMensal
      hoje="2026-10-22"
      selecionado={selecionado}
      onSelecionar={onSelecionar}
      registros={[registro("2026-10-05", ["Peito", "Tríceps"]), registro("2026-10-14", ["Costas"])]}
    />,
  );
  return onSelecionar;
};

describe("CalendarioMensal", () => {
  it("mostra o mês do dia selecionado com todos os dias", () => {
    montar();
    expect(screen.getByRole("heading", { name: /Outubro/ })).toHaveTextContent("2026");
    // 31 dias de outubro + 3 botões de navegação (anterior, próximo, hoje)
    expect(screen.getAllByRole("button")).toHaveLength(31 + 3);
  });

  it("marca os dias com treino na cor do grupo principal", () => {
    montar();
    const peito = screen.getByRole("button", { name: /05\/10\/2026, treino de Peito e Tríceps/ });
    expect(peito.querySelector("[data-grupo]")).toHaveAttribute("data-grupo", "Peito");
    const costas = screen.getByRole("button", { name: /14\/10\/2026, treino de Costas/ });
    expect(costas.querySelector("[data-grupo]")).toHaveAttribute("data-grupo", "Costas");
    expect(document.querySelectorAll("[data-grupo]")).toHaveLength(2);
  });

  it("exibe a legenda com os 9 grupos", () => {
    montar();
    expect(screen.getByRole("list", { name: "Legenda de cores" }).children).toHaveLength(9);
  });

  it("emite a data ao tocar em um dia", () => {
    const onSelecionar = montar();
    fireEvent.click(screen.getByRole("button", { name: /10\/10\/2026/ }));
    expect(onSelecionar).toHaveBeenCalledWith("2026-10-10");
  });

  it("navega entre meses (inclusive virada de ano) e volta com 'Hoje'", () => {
    const onSelecionar = montar();
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(screen.getByRole("heading", { name: /Novembro/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(screen.getByRole("heading", { name: /Janeiro/ })).toHaveTextContent("2027");
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    expect(screen.getByRole("heading", { name: /Dezembro/ })).toHaveTextContent("2026");

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(screen.getByRole("heading", { name: /Outubro/ })).toBeInTheDocument();
    expect(onSelecionar).toHaveBeenLastCalledWith("2026-10-22");
  });
});
