import { describe, expect, it } from "vitest";
import type { ExercicioWger } from "./catalogo";
import { acharExercicioComFoto } from "./foto";

const ex = (nome: string, miniatura?: string): ExercicioWger => ({
  id: 1, nome, grupo: "Peito", autor: "x", musculos: [], secundarios: [], equipamentos: [],
  ...(miniatura ? { miniatura } : {}),
});

describe("acharExercicioComFoto", () => {
  it("acha pelo nome ignorando acentos e maiúsculas", () => {
    expect(acharExercicioComFoto([ex("Flexão", "u")], "flexao")?.miniatura).toBe("u");
  });
  it("ignora exercício sem foto", () => {
    expect(acharExercicioComFoto([ex("Flexão")], "Flexão")).toBeNull();
  });
});
