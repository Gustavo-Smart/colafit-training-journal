import { describe, expect, it } from "vitest";
import { PECA_CHAO, trajetoriaPorQuadros, validarMontagem, type Montagem } from "./montagem";

describe("trajetoriaPorQuadros", () => {
  const f = trajetoriaPorQuadros([
    { fase: 0, estado: { "b.y": 0 } },
    { fase: 0.5, estado: { "b.y": 1 } },
  ]);

  it("passa exatamente pelos quadros", () => {
    expect(f(0)["b.y"]).toBeCloseTo(0, 9);
    expect(f(0.5)["b.y"]).toBeCloseTo(1, 9);
  });

  it("é cíclica, sem salto entre o fim e o começo", () => {
    expect(f(1)["b.y"]).toBeCloseTo(0, 9);
    expect(f(0.999)["b.y"]).toBeLessThan(0.01);
  });

  it("interpola entre quadros vizinhos de forma crescente", () => {
    expect(f(0.25)["b.y"]).toBeGreaterThan(0);
    expect(f(0.25)["b.y"]).toBeLessThan(1);
    let anterior = f(0)["b.y"] ?? 0;
    for (let i = 1; i <= 10; i++) {
      const atual = f(i * 0.05)["b.y"] ?? 0;
      expect(atual).toBeGreaterThan(anterior);
      anterior = atual;
    }
  });

  it("normaliza fases negativas", () => {
    expect(f(-0.25)["b.y"]).toBeCloseTo(f(0.75)["b.y"] ?? 0, 9);
  });

  it("lança se as fases não são estritamente crescentes", () => {
    expect(() =>
      trajetoriaPorQuadros([
        { fase: 0.5, estado: { "b.y": 0 } },
        { fase: 0.5, estado: { "b.y": 1 } },
      ]),
    ).toThrow();
    expect(() =>
      trajetoriaPorQuadros([
        { fase: 0.5, estado: { "b.y": 0 } },
        { fase: 0.2, estado: { "b.y": 1 } },
      ]),
    ).toThrow();
  });

  it("lança se os quadros têm chaves diferentes", () => {
    expect(() =>
      trajetoriaPorQuadros([
        { fase: 0, estado: { "b.y": 0 } },
        { fase: 0.5, estado: { "b.z": 1 } },
      ]),
    ).toThrow();
  });
});

describe("validarMontagem", () => {
  const base = (): Montagem => ({
    pecas: [{ id: "b", tipo: "barra", abertura: 0.8 }],
    trajetoria: () => ({ "b.y": 1, "b.z": 0 }),
    contatos: [
      { parte: "maoE", peca: "b", ponto: "maoE", tipo: "pegada", pegada: "pronada" },
      { parte: "maoD", peca: "b", ponto: "maoD", tipo: "pegada", pegada: "pronada" },
    ],
  });

  it("aceita uma montagem de barra válida", () => {
    expect(() => validarMontagem(base())).not.toThrow();
  });

  it("aceita contato com o chão no ponto plano", () => {
    const m = base();
    expect(() =>
      validarMontagem({
        ...m,
        contatos: [...m.contatos, { parte: "peE", peca: PECA_CHAO, ponto: "plano", tipo: "apoio" }],
      }),
    ).not.toThrow();
  });

  it("lança para peça inexistente", () => {
    const m = base();
    expect(() =>
      validarMontagem({
        ...m,
        contatos: [{ parte: "maoE", peca: "x", ponto: "maoE", tipo: "pegada" }],
      }),
    ).toThrow(/peça/i);
  });

  it("lança para ponto que a peça não tem", () => {
    const m = base();
    expect(() =>
      validarMontagem({
        ...m,
        contatos: [{ parte: "maoE", peca: "b", ponto: "quadril", tipo: "apoio" }],
      }),
    ).toThrow(/ponto/i);
  });

  it("lança se o chão for usado com ponto diferente de plano", () => {
    const m = base();
    expect(() =>
      validarMontagem({
        ...m,
        contatos: [{ parte: "peE", peca: PECA_CHAO, ponto: "peE", tipo: "apoio" }],
      }),
    ).toThrow(/ponto/i);
  });

  it("lança se a trajetória em fase 0 não tem todas as grandezas", () => {
    const m = base();
    expect(() => validarMontagem({ ...m, trajetoria: () => ({ "b.y": 1 }) })).toThrow(/b\.z/);
  });
});
