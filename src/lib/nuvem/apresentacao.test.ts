import { describe, expect, it } from "vitest";

import { descreverStatus, filtrarAlteracoes } from "./apresentacao";
import type { AlteracaoRegistrada } from "./repositorio";

const alt = (id: number, operacao: AlteracaoRegistrada["operacao"]): AlteracaoRegistrada => ({
  id,
  tabela: "registros_treino",
  operacao,
  resumo: "Treino de 20/12/2026 (Peito)",
  feito_em: "2026-12-20T10:00:00Z",
});

describe("filtrarAlteracoes", () => {
  const lista = [alt(1, "INSERT"), alt(2, "UPDATE"), alt(3, "DELETE")];
  it("separa exclusões de criações e mudanças", () => {
    expect(filtrarAlteracoes(lista, "todas")).toHaveLength(3);
    expect(filtrarAlteracoes(lista, "exclusoes").map((a) => a.id)).toEqual([3]);
    expect(filtrarAlteracoes(lista, "alteracoes").map((a) => a.id)).toEqual([1, 2]);
  });
});

describe("descreverStatus", () => {
  it("fala de pendências quando há alterações sem subir", () => {
    expect(descreverStatus({ fase: "offline", ultima: null, pendentes: 2 })).toContain(
      "2 alterações",
    );
    expect(descreverStatus({ fase: "erro", ultima: null, pendentes: 1 })).toContain("1 alteração");
  });
  it("tudo certo mostra a última sincronização", () => {
    expect(descreverStatus({ fase: "ok", ultima: "2026-12-20T10:00:00Z", pendentes: 0 })).toContain(
      "Última sincronização",
    );
    expect(descreverStatus({ fase: "inativa", ultima: null, pendentes: 0 })).toBe(
      "Ainda não sincronizado.",
    );
  });
});
