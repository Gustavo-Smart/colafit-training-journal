import { afterEach, describe, expect, it, vi } from "vitest";

import { pedirArmazenamentoPersistente, situacaoDoArmazenamento } from "./armazenamento";

function simular(storage: unknown) {
  vi.stubGlobal("navigator", { storage });
}

afterEach(() => vi.unstubAllGlobals());

describe("armazenamento persistente", () => {
  it("fica indisponível quando o navegador não tem a API", async () => {
    simular(undefined);
    expect(await situacaoDoArmazenamento()).toBe("indisponivel");
    expect(await pedirArmazenamentoPersistente()).toBe("indisponivel");
  });

  it("não pede de novo quando já é persistente", async () => {
    const persist = vi.fn();
    simular({ persisted: async () => true, persist });
    expect(await pedirArmazenamentoPersistente()).toBe("protegido");
    expect(persist).not.toHaveBeenCalled();
  });

  it("pede e reflete a decisão do navegador", async () => {
    simular({ persisted: async () => false, persist: async () => true });
    expect(await pedirArmazenamentoPersistente()).toBe("protegido");
    simular({ persisted: async () => false, persist: async () => false });
    expect(await pedirArmazenamentoPersistente()).toBe("nao-protegido");
  });

  it("não lança quando a API falha", async () => {
    simular({
      persisted: async () => {
        throw new Error("falha");
      },
      persist: async () => {
        throw new Error("falha");
      },
    });
    expect(await situacaoDoArmazenamento()).toBe("indisponivel");
    expect(await pedirArmazenamentoPersistente()).toBe("indisponivel");
  });
});
