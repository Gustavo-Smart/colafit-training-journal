import { describe, expect, it } from "vitest";
import { obterCombinacoesValidas, combinacaoDosGrupos } from "./combinacoes";
import { GRUPOS_MUSCULARES } from "./constantes";
import { estimarDuracaoMinutos } from "./duracao";
import { TREINOS_POPULARES, exerciciosDoPopular } from "./populares";
import { BIBLIOTECA } from "./sugestoes";
import { resolverMotion } from "@/lib/motions/resolver";

const nomesDaBiblioteca = new Set(
  Object.values(BIBLIOTECA).flatMap((porGrupo) =>
    Object.values(porGrupo).flatMap((lista) => lista.map((e) => e.nome)),
  ),
);

describe("TREINOS_POPULARES", () => {
  it("tem ids únicos e conteúdo preenchido", () => {
    const ids = TREINOS_POPULARES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TREINOS_POPULARES) {
      expect(t.nome.trim()).not.toBe("");
      expect(t.descricao.trim()).not.toBe("");
      expect(t.exercicios.length).toBeGreaterThanOrEqual(4);
    }
  });

  it.each(TREINOS_POPULARES.map((t) => [t.nome, t] as const))(
    "%s: grupos formam uma combinação válida (principal + parceiros)",
    (_, t) => {
      for (const g of t.grupos) expect(GRUPOS_MUSCULARES).toContain(g);
      const [principal, ...resto] = t.grupos;
      expect(obterCombinacoesValidas(principal!)).toContain(combinacaoDosGrupos(t.grupos));
      expect(new Set(t.grupos).size).toBe(resto.length + 1);
    },
  );

  it.each(TREINOS_POPULARES.map((t) => [t.nome, t] as const))(
    "%s: só usa exercícios do catálogo curado, todos com movimento 3D",
    (_, t) => {
      for (const e of t.exercicios) {
        expect(nomesDaBiblioteca, `fora do catálogo: ${e.nome}`).toContain(e.nome);
        expect(resolverMotion(e.nome), `sem motion: ${e.nome}`).not.toBeNull();
      }
    },
  );

  it.each(TREINOS_POPULARES.map((t) => [t.nome, t] as const))(
    "%s: séries e repetições estimam uma duração",
    (_, t) => {
      for (const e of t.exercicios) {
        expect(Number(e.series)).toBeGreaterThan(0);
        expect(e.repeticoes.trim()).not.toBe("");
      }
      expect(estimarDuracaoMinutos(t.exercicios, "geral")).toBeGreaterThan(0);
    },
  );

  it("exerciciosDoPopular devolve cópia: editar não altera o treino pronto", () => {
    const t = TREINOS_POPULARES[0]!;
    const copia = exerciciosDoPopular(t);
    copia[0]!.nome = "Outro";
    copia.pop();
    expect(t.exercicios[0]!.nome).not.toBe("Outro");
    expect(exerciciosDoPopular(t)).toHaveLength(t.exercicios.length);
  });
});
