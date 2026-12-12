import { describe, expect, it } from "vitest";
import type { RegistroTreino } from "./dominio/constantes";
import { formularioDoRegistro } from "./formulario";

const registro: RegistroTreino = {
  id: "1",
  data: "2026-12-10",
  grupos_musculares: ["Peito", "Tríceps"],
  foco: "hipertrofia",
  exercicios: [
    {
      nome: "Supino reto",
      series: "4",
      repeticoes: "8-12",
      series_feitas: [{ carga: 40, repeticoes: 10 }],
    },
  ],
  observacoes: "ombro ok",
  criado_em: "",
  atualizado_em: "",
};

describe("formularioDoRegistro", () => {
  it("editar mantém data, observações e as cargas já registradas", () => {
    const f = formularioDoRegistro(registro, false, "2026-12-12");
    expect(f.data).toBe("2026-12-10");
    expect(f.observacoes).toBe("ombro ok");
    expect(f.exercicios[0]?.series_feitas).toEqual([{ carga: 40, repeticoes: 10 }]);
  });

  it("copiar leva o plano para hoje, sem observações e sem as cargas do dia antigo", () => {
    const f = formularioDoRegistro(registro, true, "2026-12-12");
    expect(f.data).toBe("2026-12-12");
    expect(f.observacoes).toBe("");
    expect(f.exercicios).toEqual([{ nome: "Supino reto", series: "4", repeticoes: "8-12" }]);
  });

  it("não compartilha os objetos com o registro original", () => {
    const f = formularioDoRegistro(registro, false, "2026-12-12");
    f.exercicios[0]!.nome = "Outro";
    expect(registro.exercicios[0]?.nome).toBe("Supino reto");
  });
});
