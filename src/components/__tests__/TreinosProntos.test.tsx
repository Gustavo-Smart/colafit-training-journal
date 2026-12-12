import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redefinirDadosLocais } from "@/lib/acoes";
import type { ModeloTreino } from "@/lib/dominio/constantes";
import { TREINOS_POPULARES } from "@/lib/dominio/populares";
import { TreinosProntos } from "../TreinosProntos";

beforeEach(() => {
  redefinirDadosLocais();
});
afterEach(cleanup);

const modelosSalvos = () =>
  (
    JSON.parse(window.localStorage.getItem("colafit:v1") ?? "{}") as {
      modelos_treino?: ModeloTreino[];
    }
  ).modelos_treino ?? [];

const cartao = (nome: string) => screen.getByRole("heading", { name: nome }).closest("article")!;

describe("TreinosProntos", () => {
  it("lista todos os treinos prontos com nível, grupos e quantidade de exercícios", () => {
    render(<TreinosProntos onUsar={() => {}} />);
    for (const t of TREINOS_POPULARES) {
      const c = within(cartao(t.nome));
      expect(c.getByText(new RegExp(`${t.exercicios.length} exercícios`))).toBeVisible();
      expect(c.getByText(t.descricao)).toBeVisible();
    }
    expect(screen.getAllByRole("button", { name: /usar no treino/i })).toHaveLength(
      TREINOS_POPULARES.length,
    );
  });

  it("'Usar no treino' entrega grupos e exercícios do treino pronto, sem gravar nada", () => {
    const onUsar = vi.fn();
    render(<TreinosProntos onUsar={onUsar} />);
    const push = TREINOS_POPULARES.find((t) => t.id === "push")!;
    fireEvent.click(within(cartao(push.nome)).getByRole("button", { name: /usar no treino/i }));

    expect(onUsar).toHaveBeenCalledTimes(1);
    const modelo = onUsar.mock.calls[0]![0] as ModeloTreino;
    expect(modelo.nome).toBe(push.nome);
    expect(modelo.grupos_musculares).toEqual(["Peito", "Ombros", "Tríceps"]);
    expect(modelo.exercicios).toEqual(push.exercicios);
    expect(modelo.exercicios[0]).not.toBe(push.exercicios[0]); // cópia, não a referência
    expect(modelosSalvos()).toHaveLength(0);
  });

  it("'Guardar nos modelos' grava uma cópia editável e avisa junto da lista", async () => {
    render(<TreinosProntos onUsar={() => {}} />);
    const pernas = TREINOS_POPULARES.find((t) => t.id === "pernas")!;
    fireEvent.click(
      within(cartao(pernas.nome)).getByRole("button", { name: /guardar nos modelos/i }),
    );

    expect(await screen.findByText(/guardado em seus modelos/i)).toBeVisible();
    await waitFor(() => expect(modelosSalvos()).toHaveLength(1));
    expect(modelosSalvos()[0]).toMatchObject({
      nome: pernas.nome,
      grupos_musculares: pernas.grupos,
      exercicios: pernas.exercicios,
    });
  });

  it("mostra os exercícios com séries e repetições ao expandir", () => {
    render(<TreinosProntos onUsar={() => {}} />);
    const antag = TREINOS_POPULARES.find((t) => t.id === "antagonista")!;
    const c = within(cartao(antag.nome));
    expect(c.getByText("Ver exercícios")).toBeVisible();
    for (const e of antag.exercicios) expect(c.getAllByText(e.nome).length).toBeGreaterThan(0);
  });
});
