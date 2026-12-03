import { describe, expect, it } from "vitest";

import {
  CHAVE_CONVITE,
  DIAS_SEM_CONVITE,
  conviteDispensado,
  dispensarConvite,
  ehIos,
  ehSafariIos,
} from "./instalacao";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";

describe("ehIos", () => {
  it("reconhece iPhone", () => expect(ehIos(IPHONE_SAFARI, 5)).toBe(true));
  it("reconhece iPadOS que se apresenta como Mac, pelo toque", () =>
    expect(ehIos(IPAD_DESKTOP_UA, 5)).toBe(true));
  it("não confunde Mac de mesa nem Android", () => {
    expect(ehIos(MAC, 0)).toBe(false);
    expect(ehIos(ANDROID, 5)).toBe(false);
  });
});

describe("ehSafariIos", () => {
  it("é Safari no Safari", () => expect(ehSafariIos(IPHONE_SAFARI)).toBe(true));
  it("não é Safari no Chrome do iOS", () => expect(ehSafariIos(IPHONE_CHROME)).toBe(false));
});

describe("convite de instalação", () => {
  const dia = 24 * 60 * 60 * 1000;
  const memoria = () => {
    const dados = new Map<string, string>();
    return {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
    };
  };

  it("aparece quando nunca foi dispensado", () => {
    expect(conviteDispensado(Date.now(), memoria())).toBe(false);
  });

  it("some após dispensar e volta depois do prazo", () => {
    const m = memoria();
    const t0 = Date.UTC(2026, 11, 3);
    dispensarConvite(t0, m);
    expect(m.getItem(CHAVE_CONVITE)).toBe(String(t0));
    expect(conviteDispensado(t0 + 1 * dia, m)).toBe(true);
    expect(conviteDispensado(t0 + DIAS_SEM_CONVITE * dia + 1, m)).toBe(false);
  });

  it("ignora valor corrompido e armazenamento que lança erro", () => {
    expect(conviteDispensado(Date.now(), { getItem: () => "lixo" })).toBe(false);
    const quebrado = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(conviteDispensado(Date.now(), quebrado)).toBe(false);
    expect(() => dispensarConvite(Date.now(), quebrado)).not.toThrow();
  });
});
