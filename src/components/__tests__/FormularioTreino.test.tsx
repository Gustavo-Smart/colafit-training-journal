import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redefinirDadosLocais } from "@/lib/acoes";
import { criarLinhaVazia, type ModeloTreino } from "@/lib/dominio/constantes";
import { formularioVazio, type EstadoFormulario } from "@/lib/formulario";
import { FormularioTreino } from "../FormularioTreino";
import type { Msg } from "../Mensagem";

const CHAVE = "colafit:v1";
const registrosSalvos = () =>
  (
    JSON.parse(window.localStorage.getItem(CHAVE) ?? "{}") as {
      registros_treino?: { exercicios: { nome: string }[] }[];
    }
  ).registros_treino ?? [];

interface Opcoes {
  inicial?: Partial<EstadoFormulario>;
  modelos?: ModeloTreino[];
  onSalvo?: () => void;
}

function Host({ inicial, modelos = [], onSalvo = () => {} }: Opcoes) {
  const [valor, setValor] = useState<EstadoFormulario>({
    ...formularioVazio("2026-10-22"),
    ...inicial,
  });
  const [msg, setMsg] = useState<Msg>(null);
  return (
    <FormularioTreino
      valor={valor}
      onChange={(p) => setValor((f) => ({ ...f, ...p }))}
      editando={null}
      modelos={modelos}
      mensagem={msg}
      onMensagem={setMsg}
      onSalvo={onSalvo}
      onCancelarEdicao={() => {}}
    />
  );
}

const nomes = () =>
  screen.getAllByLabelText(/^Exercício \d+$/).map((el) => (el as HTMLInputElement).value);
const preencher = (indice: number, nome: string, series = "", reps = "") => {
  fireEvent.change(screen.getByLabelText(`Exercício ${indice}`), { target: { value: nome } });
  fireEvent.change(screen.getByLabelText(`Séries do exercício ${indice}`), {
    target: { value: series },
  });
  fireEvent.change(screen.getByLabelText(`Repetições do exercício ${indice}`), {
    target: { value: reps },
  });
};

beforeEach(() => {
  redefinirDadosLocais();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("FormularioTreino", () => {
  it("adiciona e remove linhas de exercício", () => {
    render(<Host />);
    expect(nomes()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Adicionar exercício/ }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar exercício/ }));
    expect(nomes()).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Remover exercício 2" }));
    expect(nomes()).toHaveLength(2);
  });

  it("mostra o dia da semana ao lado da data e a descrição do foco", () => {
    render(<Host />);
    expect(screen.getByText(/Data · Quinta/)).toBeInTheDocument();
    expect(screen.getByText(/Treino equilibrado/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Foco do treino"), { target: { value: "forca" } });
    expect(screen.getByText(/Recuperação neuromuscular/)).toBeInTheDocument();
    expect(screen.getByText("120s")).toBeInTheDocument();
  });

  it("estima a duração em tempo real", () => {
    render(<Host />);
    expect(screen.getByText("—")).toBeInTheDocument();
    preencher(1, "Supino", "3", "20min");
    expect(screen.getByText("~1h")).toBeInTheDocument();
  });

  it("cenário 1: salva descartando a linha em branco e avisa o pai", async () => {
    const onSalvo = vi.fn();
    render(<Host onSalvo={onSalvo} />);
    preencher(1, "Supino Reto", "4", "10");
    fireEvent.click(screen.getByRole("button", { name: /Adicionar exercício/ }));
    preencher(2, "   ");
    fireEvent.click(screen.getByRole("button", { name: /Salvar registro/ }));

    expect(await screen.findByRole("status")).toHaveTextContent("Treino de 22/10/2026 salvo.");
    expect(onSalvo).toHaveBeenCalledWith("2026-10-22", false);
    expect(registrosSalvos()).toHaveLength(1);
    expect(registrosSalvos()[0]?.exercicios.map((e) => e.nome)).toEqual(["Supino Reto"]);
  });

  it("mostra erro inline quando não há exercício com nome", async () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: /Salvar registro/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Informe ao menos um exercício com nome.",
    );
    expect(registrosSalvos()).toHaveLength(0);
  });

  it("cenário 4A: pede confirmação antes de substituir exercícios preenchidos", () => {
    render(<Host inicial={{ principal: "Costas", combinacao: "Bíceps", foco: "hipertrofia" }} />);
    preencher(1, "Meu exercício", "3", "10");

    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: /Gerar treino sugerido/ }));
    expect(confirmar).toHaveBeenCalledOnce();
    expect(nomes()).toEqual(["Meu exercício"]);

    confirmar.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: /Gerar treino sugerido/ }));
    expect(nomes()).toHaveLength(6); // orçamento de 2 grupos
    expect(nomes()).not.toContain("Meu exercício");
  });

  it("gera direto, sem confirmar, quando a tabela está vazia", () => {
    const confirmar = vi.spyOn(window, "confirm");
    render(<Host inicial={{ principal: "Peito", combinacao: "sozinho" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Gerar treino sugerido/ }));
    expect(confirmar).not.toHaveBeenCalled();
    expect(nomes()).toHaveLength(4);
  });

  it("cenário 4B: foco personalizado sem modelo avisa e preserva o que foi digitado", () => {
    const irParaModelos = vi.fn();
    function ComIr() {
      const [valor, setValor] = useState<EstadoFormulario>({
        ...formularioVazio("2026-10-22"),
        principal: "Ombros",
        foco: "personalizado",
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
          onIrParaModelos={irParaModelos}
        />
      );
    }
    render(<ComIr />);
    preencher(1, "Elevação lateral", "3", "12");
    fireEvent.click(screen.getByRole("button", { name: /Gerar treino sugerido/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(/modelo salvo para essa combinação exata/);
    expect(nomes()).toEqual(["Elevação lateral"]);
    expect(irParaModelos).toHaveBeenCalledOnce();
  });

  it("foco personalizado usa o modelo mais recente e avisa quando há vários", () => {
    const base = {
      grupos_musculares: ["Peito" as const],
      exercicios: [{ nome: "Modelo X", series: "4", repeticoes: "8" }],
    };
    const modelos: ModeloTreino[] = [
      { ...base, id: "1", nome: "Antigo", criado_em: "2026-01-01" },
      {
        ...base,
        id: "2",
        nome: "Novo",
        criado_em: "2026-02-01",
        exercicios: [{ nome: "Do novo", series: "4", repeticoes: "8" }],
      },
    ];
    render(<Host inicial={{ foco: "personalizado" }} modelos={modelos} />);
    fireEvent.click(screen.getByRole("button", { name: /Gerar treino sugerido/ }));
    expect(nomes()).toEqual(["Do novo"]);
    expect(screen.getByRole("status")).toHaveTextContent(/2 modelos/);
  });

  it("cenário 6: salva o treino atual como modelo com o nome informado", async () => {
    render(<Host />);
    preencher(1, "Supino", "4", "8");
    fireEvent.click(screen.getByRole("button", { name: /Salvar como modelo/ }));
    fireEvent.change(screen.getByLabelText("Nome do modelo"), {
      target: { value: "Peito Pesado A" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Modelo “Peito Pesado A” salvo.");
    const salvo = JSON.parse(window.localStorage.getItem(CHAVE) ?? "{}") as {
      modelos_treino: { nome: string }[];
    };
    expect(salvo.modelos_treino.map((m) => m.nome)).toEqual(["Peito Pesado A"]);
  });

  it("não deixa salvar como modelo sem exercícios", () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: /Salvar como modelo/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(/ao menos um exercício/);
    expect(screen.queryByLabelText("Nome do modelo")).not.toBeInTheDocument();
  });
});

describe("TabelaExercicios (linhas vazias)", () => {
  it("começa com uma linha vazia", () => {
    render(<Host />);
    expect(nomes()).toEqual([criarLinhaVazia().nome]);
  });
});
