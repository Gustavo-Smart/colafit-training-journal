import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ItemExercicio } from "@/lib/dominio/constantes";
import type { ExercicioWger } from "@/lib/wger/catalogo";
import type { ResultadoCatalogo } from "@/lib/wger/cliente";
import { lerConfigWger } from "@/lib/wger/config";
import { BuscaExercicioWger } from "../BuscaExercicioWger";

afterEach(cleanup);

const catalogo: ExercicioWger[] = [
  {
    id: 1,
    nome: "Rosca martelo",
    grupo: "Bíceps",
    autor: "ana",
    musculos: ["Bíceps", "Braquial"],
    secundarios: ["Ombros"],
    equipamentos: ["Halteres"],
    miniatura: "https://wger.de/media/rosca.png",
    passos: ["Segure os halteres.", "Suba sem balançar."],
  },
  {
    id: 2,
    nome: "Supino reto",
    grupo: "Peito",
    autor: "bia",
    musculos: ["Peitoral"],
    secundarios: [],
    equipamentos: ["Barra", "Banco"],
  },
  {
    id: 3,
    nome: "Tríceps francês",
    grupo: "Tríceps",
    autor: "caio",
    musculos: ["Tríceps"],
    secundarios: [],
    equipamentos: ["Halteres"],
  },
];

const muitos: ExercicioWger[] = Array.from({ length: 20 }, (_, i) => ({
  id: 100 + i,
  nome: `Exercício ${String(i + 1).padStart(2, "0")}`,
  grupo: "Peito",
  autor: "x",
  musculos: [],
  secundarios: [],
  equipamentos: [],
}));

function Host({
  inicial,
  carregar,
  aoMudar,
}: {
  inicial: ItemExercicio[];
  carregar: () => Promise<ResultadoCatalogo>;
  aoMudar?: (l: ItemExercicio[]) => void;
}) {
  const [linhas, setLinhas] = useState(inicial);
  return (
    <>
      <BuscaExercicioWger
        linhas={linhas}
        carregar={carregar}
        onChange={(l) => {
          setLinhas(l);
          aoMudar?.(l);
        }}
      />
      <output data-testid="nomes">{linhas.map((l) => l.nome).join("|")}</output>
    </>
  );
}

const abrir = () =>
  fireEvent.click(screen.getByRole("button", { name: /buscar no catálogo wger/i }));

describe("BuscaExercicioWger", () => {
  it("não chama a rede até o usuário abrir a busca", () => {
    const carregar = vi.fn(async () => ({ ok: true as const, catalogo, origem: "rede" as const }));
    render(<Host inicial={[]} carregar={carregar} />);
    expect(carregar).not.toHaveBeenCalled();
    abrir();
    expect(carregar).toHaveBeenCalledTimes(1);
  });

  it("lista, filtra por texto (sem acento) e mostra grupo e autor", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    expect(await screen.findByRole("button", { name: "Adicionar Rosca martelo" })).toBeVisible();
    expect(screen.getByText("por ana")).toBeVisible();

    fireEvent.change(screen.getByLabelText("Buscar exercício no wger"), {
      target: { value: "triceps fran" },
    });
    expect(screen.getByRole("button", { name: "Adicionar Tríceps francês" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Adicionar Rosca martelo" })).toBeNull();
  });

  it("filtra por grupo muscular", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    await screen.findByRole("button", { name: "Adicionar Supino reto" });
    fireEvent.change(screen.getByLabelText("Filtrar por grupo muscular"), {
      target: { value: "Peito" },
    });
    expect(screen.queryByRole("button", { name: "Adicionar Rosca martelo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Adicionar Supino reto" })).toBeVisible();
  });

  it("mostra músculos, equipamento e foto de cada exercício", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    await screen.findByRole("button", { name: "Adicionar Rosca martelo" });
    // o músculo igual ao grupo (Bíceps) não repete o selo; só o que acrescenta informação
    expect(screen.getByText("Braquial")).toBeVisible();
    expect(screen.getByText("Barra · Banco")).toBeVisible();
    // foto decorativa (alt vazio): só o exercício que tem miniatura recebe <img>
    const fotos = document.querySelectorAll("img");
    expect(fotos).toHaveLength(1);
    expect(fotos[0]).toHaveAttribute("src", "https://wger.de/media/rosca.png");
  });

  it("filtra por equipamento", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    await screen.findByRole("button", { name: "Adicionar Supino reto" });
    fireEvent.change(screen.getByLabelText("Filtrar por equipamento"), {
      target: { value: "Halteres" },
    });
    expect(screen.queryByRole("button", { name: "Adicionar Supino reto" })).toBeNull();
    expect(screen.getByRole("button", { name: "Adicionar Rosca martelo" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Adicionar Tríceps francês" })).toBeVisible();
  });

  it("abre o detalhe (como fazer e músculos secundários) sem adicionar ao treino", async () => {
    const aoMudar = vi.fn();
    render(
      <Host
        inicial={[]}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
        aoMudar={aoMudar}
      />,
    );
    abrir();
    const botao = await screen.findByRole("button", { name: "Detalhes de Rosca martelo" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Suba sem balançar.")).toBeVisible();
    expect(screen.getByText(/também trabalha:/i)).toBeVisible();
    expect(aoMudar).not.toHaveBeenCalled();
    // exercício sem detalhe não ganha o botão
    expect(screen.queryByRole("button", { name: "Detalhes de Supino reto" })).toBeNull();
  });

  it("marca o que já está no treino, ignorando acento e maiúsculas, e permite adicionar vários", async () => {
    render(
      <Host
        inicial={[{ nome: "SUPINO RETO", series: "3", repeticoes: "10" }]}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
      />,
    );
    abrir();
    await screen.findByRole("button", { name: "Adicionar Supino reto" });
    expect(screen.getAllByText("no treino")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Adicionar Rosca martelo" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Tríceps francês" }));
    expect(screen.getByTestId("nomes")).toHaveTextContent(
      "SUPINO RETO|Rosca martelo|Tríceps francês",
    );
    // a busca continua aberta e os dois novos passam a aparecer como "no treino"
    expect(screen.getAllByText("no treino")).toHaveLength(3);
  });

  it("pagina a lista com 'Mostrar mais'", async () => {
    render(
      <Host inicial={[]} carregar={async () => ({ ok: true, catalogo: muitos, origem: "rede" })} />,
    );
    abrir();
    await screen.findByRole("button", { name: "Adicionar Exercício 01" });
    expect(screen.queryByRole("button", { name: "Adicionar Exercício 16" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar mais (5)" }));
    expect(screen.getByRole("button", { name: "Adicionar Exercício 20" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /mostrar mais/i })).toBeNull();
  });

  it("adiciona o nome como nova linha", async () => {
    render(
      <Host
        inicial={[{ nome: "Agachamento", series: "4", repeticoes: "8" }]}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
      />,
    );
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar Supino reto" }));
    expect(screen.getByTestId("nomes")).toHaveTextContent("Agachamento|Supino reto");
    expect(screen.getByText(/“Supino reto” adicionado ao treino/)).toBeVisible();
  });

  it("preenche a última linha quando ela está vazia, sem criar linha extra", async () => {
    const aoMudar = vi.fn();
    render(
      <Host
        inicial={[
          { nome: "Agachamento", series: "4", repeticoes: "8" },
          { nome: "", series: "3", repeticoes: "" },
        ]}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
        aoMudar={aoMudar}
      />,
    );
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar Rosca martelo" }));
    expect(aoMudar).toHaveBeenLastCalledWith([
      { nome: "Agachamento", series: "4", repeticoes: "8" },
      { nome: "Rosca martelo", series: "3", repeticoes: "" },
    ]);
  });

  it("mostra erro e permite tentar de novo", async () => {
    const carregar = vi
      .fn<() => Promise<ResultadoCatalogo>>()
      .mockResolvedValueOnce({ ok: false, erro: "Não foi possível carregar o catálogo do wger." })
      .mockResolvedValueOnce({ ok: true, catalogo, origem: "rede" });
    render(<Host inicial={[]} carregar={carregar} />);
    abrir();
    expect(await screen.findByRole("alert")).toHaveTextContent(/catálogo do wger/i);

    fireEvent.click(screen.getByRole("button", { name: /tentar de novo/i }));
    expect(await screen.findByRole("button", { name: "Adicionar Rosca martelo" })).toBeVisible();
    expect(carregar).toHaveBeenCalledTimes(2);
  });

  it("avisa quando está usando o catálogo salvo sem conexão", async () => {
    render(
      <Host
        inicial={[]}
        carregar={async () => ({ ok: true, catalogo, origem: "cache-vencido" })}
      />,
    );
    abrir();
    expect(await screen.findByText(/sem conexão: mostrando o catálogo salvo/i)).toBeVisible();
  });

  it("mostra a atribuição CC-BY-SA com link para o wger", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    await waitFor(() => expect(screen.getByRole("link", { name: "wger.de" })).toBeVisible());
    expect(screen.getByRole("link", { name: "CC-BY-SA" })).toHaveAttribute(
      "href",
      expect.stringContaining("creativecommons.org/licenses/by-sa"),
    );
  });

  it("não renderiza nada quando VITE_WGER_ATIVO desliga a busca", () => {
    const { container } = render(
      <BuscaExercicioWger
        linhas={[]}
        onChange={() => {}}
        config={lerConfigWger({ VITE_WGER_ATIVO: "false" })}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("com wger próprio, credita o servidor configurado e não afirma CC-BY-SA", async () => {
    render(
      <BuscaExercicioWger
        linhas={[]}
        onChange={() => {}}
        config={lerConfigWger({ VITE_WGER_URL: "https://treino.exemplo.com/api/v2" })}
        carregar={async () => ({ ok: true, catalogo, origem: "rede" })}
      />,
    );
    abrir();
    const link = await screen.findByRole("link", { name: "treino.exemplo.com" });
    expect(link).toHaveAttribute("href", "https://treino.exemplo.com");
    expect(screen.queryByRole("link", { name: "CC-BY-SA" })).toBeNull();
  });

  it("informa quando a busca não encontra nada", async () => {
    render(<Host inicial={[]} carregar={async () => ({ ok: true, catalogo, origem: "rede" })} />);
    abrir();
    await screen.findByRole("button", { name: "Adicionar Rosca martelo" });
    fireEvent.change(screen.getByLabelText("Buscar exercício no wger"), {
      target: { value: "zzzz" },
    });
    expect(screen.getByText("Nenhum exercício encontrado.")).toBeVisible();
  });
});
