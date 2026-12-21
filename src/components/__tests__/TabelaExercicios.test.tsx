import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_SERIES_REGISTRADAS,
  SERIES_PADRAO,
  type ItemExercicio,
} from "@/lib/dominio/constantes";
import { TabelaExercicios } from "../TabelaExercicios";

function Host() {
  const [linhas, setLinhas] = useState<ItemExercicio[]>([
    { nome: "Supino reto", series: "", repeticoes: "10-12" },
  ]);
  return <TabelaExercicios linhas={linhas} onChange={setLinhas} />;
}

const campoSeries = () => screen.getByLabelText("Séries do exercício 1");
const resumo = (series: string) => screen.getByText(`${series} × 10-12`);

afterEach(cleanup);

describe("TabelaExercicios — Séries", () => {
  it("remove letras e sinais, mantendo somente os números digitados", () => {
    render(<Host />);
    fireEvent.change(campoSeries(), { target: { value: "-2abc4" } });
    expect(campoSeries()).toHaveValue("24");
    expect(resumo("24")).toBeInTheDocument();
  });

  it("usa no máximo dois dígitos e limita o valor ao máximo de séries", () => {
    render(<Host />);
    fireEvent.change(campoSeries(), { target: { value: "999" } });
    expect(campoSeries()).toHaveValue(String(MAX_SERIES_REGISTRADAS));
    expect(resumo(String(MAX_SERIES_REGISTRADAS))).toBeInTheDocument();
  });

  it("mostra o mesmo padrão no placeholder e no cabeçalho quando vazio ou zero", () => {
    render(<Host />);
    expect(campoSeries()).toHaveAttribute("placeholder", SERIES_PADRAO);
    expect(resumo(SERIES_PADRAO)).toBeInTheDocument();

    fireEvent.change(campoSeries(), { target: { value: "0" } });
    expect(campoSeries()).toHaveValue("0");
    expect(resumo(SERIES_PADRAO)).toBeInTheDocument();
  });
});
