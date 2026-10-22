import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { atualizarDiaCiclo, redefinirDadosLocais, salvarRegistro } from "@/lib/acoes";
import { DIAS_SEMANA_ROTULOS, type DiaCiclo } from "@/lib/dominio/constantes";
import { SecaoCicloSemanal } from "../SecaoCicloSemanal";

const cicloSalvo = () =>
  (
    JSON.parse(window.localStorage.getItem("colafit:v1") ?? "{}") as {
      ciclo_semanal_dias: DiaCiclo[];
    }
  ).ciclo_semanal_dias;
const dia = (n: number) => cicloSalvo().find((d) => d.dia_semana === n)!;

beforeEach(() => {
  redefinirDadosLocais();
});
afterEach(cleanup);

describe("SecaoCicloSemanal", () => {
  it("lista os 7 dias de segunda a domingo", () => {
    render(<SecaoCicloSemanal />);
    const tipos = screen.getAllByLabelText(/^Tipo de /).map((el) => el.getAttribute("aria-label"));
    expect(tipos).toEqual([1, 2, 3, 4, 5, 6, 0].map((i) => `Tipo de ${DIAS_SEMANA_ROTULOS[i]}`));
  });

  it("padrão inicial: segunda, quarta e sexta são treino", () => {
    render(<SecaoCicloSemanal />);
    expect(screen.getByLabelText("Tipo de Segunda")).toHaveValue("treino");
    expect(screen.getByLabelText("Tipo de Terça")).toHaveValue("descanso");
    expect(screen.getByLabelText("Tipo de Quarta")).toHaveValue("treino");
    expect(screen.getByLabelText("Tipo de Sexta")).toHaveValue("treino");
  });

  it("persiste imediatamente cada alteração", async () => {
    render(<SecaoCicloSemanal />);
    fireEvent.change(screen.getByLabelText("Tipo de Terça"), { target: { value: "treino" } });
    fireEvent.change(screen.getByLabelText("Foco de Segunda"), { target: { value: "forca" } });
    await screen.findByLabelText("Foco de Terça");
    expect(dia(2).tipo).toBe("treino");
    expect(dia(1).foco).toBe("forca");
  });

  it("esconde grupo, combinação e foco nos dias de descanso", () => {
    render(<SecaoCicloSemanal />);
    expect(screen.queryByLabelText("Foco de Terça")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Foco de Segunda")).toBeInTheDocument();
  });

  it("reset defensivo: trocar o grupo principal descarta combinação que deixou de valer", async () => {
    render(<SecaoCicloSemanal />);
    // Segunda = Peito + Tríceps. Pernas não combina com Tríceps → volta para 'sozinho'.
    const linhaSegunda = screen.getByLabelText("Tipo de Segunda").closest("div")!.parentElement!;
    fireEvent.change(within(linhaSegunda).getByLabelText("Grupo principal"), {
      target: { value: "Pernas" },
    });
    await within(linhaSegunda).findByDisplayValue("Pernas");
    expect(dia(1).grupos_musculares).toEqual(["Pernas"]);
    expect(within(linhaSegunda).getByLabelText("Combinação")).toHaveValue("sozinho");
  });

  it("mantém a combinação quando continua válida (Costas + Bíceps → Peito + Bíceps)", async () => {
    render(<SecaoCicloSemanal />);
    const linhaQuarta = screen.getByLabelText("Tipo de Quarta").closest("div")!.parentElement!;
    fireEvent.change(within(linhaQuarta).getByLabelText("Grupo principal"), {
      target: { value: "Peito" },
    });
    await within(linhaQuarta).findByDisplayValue("Peito");
    expect(dia(3).grupos_musculares).toEqual(["Peito", "Bíceps"]);
  });

  it("bloqueia a geração quando nenhum dia é de treino", async () => {
    for (const d of cicloSalvo()) await atualizarDiaCiclo({ ...d, tipo: "descanso" });
    render(<SecaoCicloSemanal />);
    expect(screen.getByRole("button", { name: /Gerar treinos do padrão semanal/ })).toBeDisabled();
    expect(screen.getByText(/Marque ao menos um dia/)).toBeInTheDocument();
  });

  it("cenário 5: gera o ciclo, preserva o dia existente e mostra o relatório inline", async () => {
    for (const d of cicloSalvo()) {
      await atualizarDiaCiclo({
        ...d,
        tipo: d.dia_semana === 1 || d.dia_semana === 3 ? "treino" : "descanso",
      });
    }
    await salvarRegistro({
      data: "2026-11-02",
      grupos_musculares: ["Peito"],
      foco: "geral",
      exercicios: [{ nome: "Manual", series: "3", repeticoes: "10" }],
      observacoes: "",
    });

    render(<SecaoCicloSemanal />);
    fireEvent.change(screen.getByLabelText("Gerar a partir de"), {
      target: { value: "2026-11-02" },
    });
    fireEvent.change(screen.getByLabelText(/^Semanas/), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Gerar treinos do padrão semanal/ }));

    const relatorio = await screen.findByRole("status");
    expect(relatorio).toHaveTextContent("3 treinos criados entre 02/11/2026 e 15/11/2026");
    expect(relatorio).toHaveTextContent("1 dia ignorado (já tinha treino)");
    expect(relatorio).toHaveTextContent("0 dias sem modelo/sugestão");
  });

  it("limita as semanas ao intervalo 1–26 ao sair do campo", () => {
    render(<SecaoCicloSemanal />);
    const campo = screen.getByLabelText(/^Semanas/);
    fireEvent.change(campo, { target: { value: "99" } });
    fireEvent.blur(campo);
    expect(campo).toHaveValue("26");
    fireEvent.change(campo, { target: { value: "0" } });
    fireEvent.blur(campo);
    expect(campo).toHaveValue("1");
  });
});
