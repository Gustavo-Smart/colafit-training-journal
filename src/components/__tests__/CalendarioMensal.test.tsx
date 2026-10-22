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
      registros={[
        registro("2026-10-05", ["Peito", "Tríceps"]),
        registro("2026-10-14", ["Costas"]),
        registro("2026-10-19", ["Pernas"]),
      ]}
    />,
  );
  return onSelecionar;
};

const expandir = () => fireEvent.click(screen.getByRole("button", { name: "Ver o mês completo" }));

describe("CalendarioMensal", () => {
  it("começa recolhido na semana do dia selecionado (7 dias)", () => {
    montar();
    expect(screen.getByRole("heading", { name: /Outubro/ })).toHaveTextContent("2026");
    // 22/10/2026 é quinta: a semana vai de 18/10 a 24/10.
    expect(screen.getByRole("button", { name: /^18\/10\/2026/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^24\/10\/2026/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^17\/10\/2026/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^25\/10\/2026/ })).not.toBeInTheDocument();
    // 7 dias + anterior, próxima, hoje + alternar
    expect(screen.getAllByRole("button")).toHaveLength(7 + 4);
    expect(screen.getByText("1 treino na semana")).toBeInTheDocument();
  });

  it("expande para o mês inteiro e recolhe de volta", () => {
    montar();
    expandir();
    // 31 dias + anterior, próximo, hoje + alternar
    expect(screen.getAllByRole("button")).toHaveLength(31 + 4);
    expect(screen.getByText("3 treinos no mês")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Recolher para a semana" }));
    expect(screen.getAllByRole("button")).toHaveLength(7 + 4);
  });

  it("marca cada grupo do dia com um ponto na sua cor (até 3)", () => {
    montar();
    expandir();
    const peito = screen.getByRole("button", { name: /05\/10\/2026, treino de Peito e Tríceps/ });
    const pontos = [...peito.querySelectorAll("[data-grupo]")].map((p) =>
      p.getAttribute("data-grupo"),
    );
    expect(pontos).toEqual(["Peito", "Tríceps"]);
    const costas = screen.getByRole("button", { name: /14\/10\/2026, treino de Costas/ });
    expect(costas.querySelector("[data-grupo]")).toHaveAttribute("data-grupo", "Costas");
  });

  it("mostra na legenda só os grupos usados no mês, apenas quando expandido", () => {
    montar();
    expect(screen.queryByRole("list", { name: "Legenda de cores" })).not.toBeInTheDocument();
    expandir();
    const itens = screen.getByRole("list", { name: "Legenda de cores" }).children;
    expect([...itens].map((i) => i.textContent)).toEqual(["Peito", "Costas", "Pernas", "Tríceps"]);
  });

  it("emite a data ao tocar em um dia", () => {
    const onSelecionar = montar();
    fireEvent.click(screen.getByRole("button", { name: /20\/10\/2026/ }));
    expect(onSelecionar).toHaveBeenCalledWith("2026-10-20");
  });

  it("navega por semana (inclusive virada de mês) e volta com 'Hoje'", () => {
    const onSelecionar = montar();
    fireEvent.click(screen.getByRole("button", { name: "Próxima semana" }));
    // semana 25/10 a 31/10 — quinta é 29/10
    expect(screen.getByRole("button", { name: /^25\/10\/2026/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Próxima semana" }));
    // semana 01/11 a 07/11 — o título passa a ser Novembro
    expect(screen.getByRole("heading", { name: /Novembro/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(screen.getByRole("heading", { name: /Outubro/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(screen.getByRole("button", { name: /^18\/10\/2026/ })).toBeInTheDocument();
    expect(onSelecionar).toHaveBeenLastCalledWith("2026-10-22");
  });

  it("navega entre meses (inclusive virada de ano) quando expandido", () => {
    montar();
    expandir();
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(screen.getByRole("heading", { name: /Novembro/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(screen.getByRole("heading", { name: /Janeiro/ })).toHaveTextContent("2027");
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    expect(screen.getByRole("heading", { name: /Dezembro/ })).toHaveTextContent("2026");

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(screen.getByRole("heading", { name: /Outubro/ })).toBeInTheDocument();
  });
});
