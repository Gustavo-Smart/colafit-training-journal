import { describe, expect, it } from "vitest";
import { CONFIG_WGER_PADRAO, lerConfigWger } from "./config";

const DIA = 24 * 60 * 60 * 1000;

describe("lerConfigWger", () => {
  it("sem variáveis usa os padrões (nada a configurar, nenhum secret)", () => {
    const c = lerConfigWger({});
    expect(c).toEqual(CONFIG_WGER_PADRAO);
    expect(c).toMatchObject({
      ativo: true,
      urlBase: "https://wger.de/api/v2",
      idioma: 7,
      validadeCacheMs: 7 * DIA,
      avisos: [],
    });
  });

  it.each(["false", "FALSE", "0", "off", "nao", "não", " no "])(
    "VITE_WGER_ATIVO=%j desliga",
    (v) => {
      expect(lerConfigWger({ VITE_WGER_ATIVO: v }).ativo).toBe(false);
    },
  );

  it.each(["true", "1", "qualquer coisa", ""])("VITE_WGER_ATIVO=%j mantém ligado", (v) => {
    expect(lerConfigWger({ VITE_WGER_ATIVO: v }).ativo).toBe(true);
  });

  it("aceita URL própria, tira a barra final e preserva o caminho", () => {
    expect(lerConfigWger({ VITE_WGER_URL: "https://meu.wger.com/api/v2/" }).urlBase).toBe(
      "https://meu.wger.com/api/v2",
    );
    expect(lerConfigWger({ VITE_WGER_URL: "http://localhost:8000/api/v2" }).urlBase).toBe(
      "http://localhost:8000/api/v2",
    );
  });

  it.each([
    "http://wger.exemplo.com/api/v2", // http fora de localhost
    "ftp://wger.exemplo.com",
    "https://user:senha@wger.exemplo.com/api/v2", // credenciais na URL vazariam no bundle
    "https://wger.exemplo.com/api/v2?token=abc",
    "isso-nao-e-url",
  ])("recusa URL %j, volta ao padrão e avisa", (url) => {
    const c = lerConfigWger({ VITE_WGER_URL: url });
    expect(c.urlBase).toBe(CONFIG_WGER_PADRAO.urlBase);
    expect(c.avisos).toHaveLength(1);
    expect(c.avisos[0]).toMatch(/VITE_WGER_URL/);
  });

  it("lê idioma e dias de cache dentro dos limites", () => {
    const c = lerConfigWger({ VITE_WGER_IDIOMA: "2", VITE_WGER_CACHE_DIAS: "30" });
    expect(c.idioma).toBe(2);
    expect(c.validadeCacheMs).toBe(30 * DIA);
    expect(c.avisos).toEqual([]);
  });

  it.each(["0", "-1", "1000", "pt", "7.5", "1e2"])("idioma %j é ignorado com aviso", (v) => {
    const c = lerConfigWger({ VITE_WGER_IDIOMA: v });
    expect(c.idioma).toBe(7);
    expect(c.avisos[0]).toMatch(/VITE_WGER_IDIOMA/);
  });

  it.each(["0", "91", "-3", "muitos", "1.5"])("dias de cache %j é ignorado com aviso", (v) => {
    const c = lerConfigWger({ VITE_WGER_CACHE_DIAS: v });
    expect(c.validadeCacheMs).toBe(7 * DIA);
    expect(c.avisos[0]).toMatch(/VITE_WGER_CACHE_DIAS/);
  });

  it("ignora valores que não são texto", () => {
    expect(lerConfigWger({ VITE_WGER_IDIOMA: 2, VITE_WGER_ATIVO: false })).toMatchObject({
      idioma: 7,
      ativo: true,
    });
  });

  it("não altera o objeto de padrões compartilhado", () => {
    const c = lerConfigWger({ VITE_WGER_URL: "lixo" });
    c.avisos.push("x");
    expect(CONFIG_WGER_PADRAO.avisos).toEqual([]);
  });
});
