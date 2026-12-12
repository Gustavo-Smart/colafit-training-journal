import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UltimoRegistro } from "@/lib/dominio/cargas";
import type { ItemExercicio, SerieFeita } from "@/lib/dominio/constantes";
import { RegistroCargas } from "../RegistroCargas";

afterEach(cleanup);

const exercicio = (extra: Partial<ItemExercicio> = {}): ItemExercicio => ({
  nome: "Supino reto",
  series: "3",
  repeticoes: "10",
  ...extra,
});

const anterior: UltimoRegistro = {
  data: "2026-12-08",
  series: [
    { carga: 35, repeticoes: 10 },
    { carga: 35, repeticoes: 9 },
    { carga: 32.5, repeticoes: 8 },
  ],
};

const carga = (n: number) => screen.getByLabelText(`Carga da série ${n} em kg`);
const reps = (n: number) => screen.getByLabelText(`Repetições feitas na série ${n}`);
const preencher = (campo: HTMLElement, valor: string) => {
  fireEvent.change(campo, { target: { value: valor } });
  fireEvent.blur(campo);
};
const ultimaChamada = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)![0] as SerieFeita[];

describe("RegistroCargas", () => {
  it.each([
    ["4", 4],
    ["", 3], // sem séries informadas: padrão 3
    ["abc", 3],
    ["0", 3], // zero séries não faz sentido: cai no padrão
  ])("séries planejadas %j → %i linhas", (series, esperado) => {
    render(
      <RegistroCargas exercicio={exercicio({ series })} anterior={null} onSalvar={() => {}} />,
    );
    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(esperado);
  });

  it("limita o planejado a 12 séries ao montar", () => {
    render(
      <RegistroCargas
        exercicio={exercicio({ series: "40" })}
        anterior={null}
        onSalvar={() => {}}
      />,
    );
    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(12);
  });

  it("carrega o que já foi registrado, inclusive séries além das planejadas", () => {
    render(
      <RegistroCargas
        exercicio={exercicio({
          series: "2",
          series_feitas: [
            { carga: 40, repeticoes: 10 },
            { carga: 42.5, repeticoes: null },
            { carga: null, repeticoes: 6 },
          ],
        })}
        anterior={null}
        onSalvar={() => {}}
      />,
    );
    expect(carga(1)).toHaveValue("40");
    expect(carga(2)).toHaveValue("42,5");
    expect(reps(2)).toHaveValue("");
    expect(reps(3)).toHaveValue("6");
    expect(screen.queryByLabelText("Carga da série 4 em kg")).toBeNull();
  });

  it("grava ao sair do campo, convertendo vírgula decimal e mantendo as posições", () => {
    const onSalvar = vi.fn();
    render(<RegistroCargas exercicio={exercicio()} anterior={null} onSalvar={onSalvar} />);

    preencher(carga(2), "42,5");
    expect(ultimaChamada(onSalvar)).toEqual([
      { carga: null, repeticoes: null },
      { carga: 42.5, repeticoes: null },
      { carga: null, repeticoes: null },
    ]);

    preencher(reps(2), "8");
    expect(ultimaChamada(onSalvar)[1]).toEqual({ carga: 42.5, repeticoes: 8 });
    expect(screen.getByText("Salvo neste aparelho")).toBeVisible();
  });

  it("digitar não grava até sair do campo", () => {
    const onSalvar = vi.fn();
    render(<RegistroCargas exercicio={exercicio()} anterior={null} onSalvar={onSalvar} />);
    fireEvent.change(carga(1), { target: { value: "40" } });
    expect(onSalvar).not.toHaveBeenCalled();
    expect(screen.queryByText("Salvo neste aparelho")).toBeNull();
  });

  it("marca valor que não é número, avisa e não o grava", () => {
    const onSalvar = vi.fn();
    render(<RegistroCargas exercicio={exercicio()} anterior={null} onSalvar={onSalvar} />);
    preencher(carga(1), "quarenta");
    expect(carga(1)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(/só números/i);
    expect(ultimaChamada(onSalvar)[0]).toEqual({ carga: null, repeticoes: null });

    preencher(carga(1), "40");
    expect(carga(1)).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("mostra a última vez e usa os valores dela como sugestão nos campos vazios", () => {
    render(<RegistroCargas exercicio={exercicio()} anterior={anterior} onSalvar={() => {}} />);
    expect(screen.getByText(/última vez \(08\/12\/2026\):/i)).toBeVisible();
    expect(screen.getByText(/35 kg × 10 · 35 kg × 9 · 32,5 kg × 8/)).toBeVisible();
    expect(carga(3)).toHaveAttribute("placeholder", "32,5");
    expect(reps(2)).toHaveAttribute("placeholder", "9");
  });

  it("'Repetir' preenche só o que está vazio e grava de uma vez", () => {
    const onSalvar = vi.fn();
    render(<RegistroCargas exercicio={exercicio()} anterior={anterior} onSalvar={onSalvar} />);
    preencher(carga(1), "37,5"); // o usuário já digitou a primeira carga

    fireEvent.click(screen.getByRole("button", { name: "Repetir" }));

    expect(carga(1)).toHaveValue("37,5"); // preservado
    expect(reps(1)).toHaveValue("10");
    expect(carga(3)).toHaveValue("32,5");
    expect(ultimaChamada(onSalvar)).toEqual([
      { carga: 37.5, repeticoes: 10 },
      { carga: 35, repeticoes: 9 },
      { carga: 32.5, repeticoes: 8 },
    ]);
  });

  it("sem registro anterior não mostra a faixa 'Última vez'", () => {
    render(<RegistroCargas exercicio={exercicio()} anterior={null} onSalvar={() => {}} />);
    expect(screen.queryByText(/última vez/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Repetir" })).toBeNull();
  });

  it("adiciona e remove séries; remover grava, mas nunca fica sem nenhuma", () => {
    const onSalvar = vi.fn();
    render(
      <RegistroCargas exercicio={exercicio({ series: "1" })} anterior={null} onSalvar={onSalvar} />,
    );
    const remover = screen.getByRole("button", { name: "Remover a última série" });
    expect(remover).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /^\s*Série$/ }));
    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(2);
    preencher(carga(2), "50");

    fireEvent.click(remover);
    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(1);
    expect(ultimaChamada(onSalvar)).toEqual([{ carga: null, repeticoes: null }]);
    expect(remover).toBeDisabled();
  });

  it("mostra o volume (carga × repetições) quando há séries completas", () => {
    render(
      <RegistroCargas
        exercicio={exercicio({
          series_feitas: [
            { carga: 40, repeticoes: 10 },
            { carga: 42.5, repeticoes: 8 },
          ],
        })}
        anterior={null}
        onSalvar={() => {}}
      />,
    );
    expect(screen.getByText("Volume: 740 kg")).toBeVisible();
  });
});
