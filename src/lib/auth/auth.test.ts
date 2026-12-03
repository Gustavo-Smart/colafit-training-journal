import { beforeEach, describe, expect, it, vi } from "vitest";

import { caminhoInterno } from "./caminho";
import { ehChaveServiceRole, lerConfigSupabase } from "./config";
import { mensagemDeErroAuth } from "./erros";
import { criarServicoAuth, type AuthLike } from "./servico";
import {
  iniciarSessaoCom,
  lerEstadoSessao,
  lerUsuarioGuardado,
  redefinirSessaoParaTestes,
} from "./sessao";
import { validarCadastro, validarLogin, validarRecuperacao, validarRedefinicao } from "./validacao";

const base64url = (o: object) =>
  btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const jwt = (payload: object) => `${base64url({ alg: "HS256" })}.${base64url(payload)}.assinatura`;

describe("lerConfigSupabase", () => {
  const chaveAnon = jwt({ role: "anon" });

  it("aceita URL https e chave pública", () => {
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: "https://abc.supabase.co/",
        VITE_SUPABASE_PUBLISHABLE_KEY: chaveAnon,
      }),
    ).toEqual({ url: "https://abc.supabase.co", chave: chaveAnon });
  });

  it("aceita o nome antigo da variável (ANON_KEY) e localhost em http", () => {
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: "http://127.0.0.1:54321",
        VITE_SUPABASE_ANON_KEY: chaveAnon,
      }),
    ).toEqual({ url: "http://127.0.0.1:54321", chave: chaveAnon });
  });

  it("fica desativado sem configuração, com URL inválida ou http fora de localhost", () => {
    const url = "https://abc.supabase.co";
    expect(lerConfigSupabase({})).toBeNull();
    expect(lerConfigSupabase({ VITE_SUPABASE_URL: url })).toBeNull();
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: "nao-e-url",
        VITE_SUPABASE_PUBLISHABLE_KEY: chaveAnon,
      }),
    ).toBeNull();
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: "http://abc.supabase.co",
        VITE_SUPABASE_PUBLISHABLE_KEY: chaveAnon,
      }),
    ).toBeNull();
  });

  it("recusa chave service_role e sb_secret no navegador", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(ehChaveServiceRole(jwt({ role: "service_role" }))).toBe(true);
    expect(ehChaveServiceRole("sb_secret_abc")).toBe(true);
    expect(ehChaveServiceRole(chaveAnon)).toBe(false);
    expect(ehChaveServiceRole("sb_publishable_abc")).toBe(false);
    expect(
      lerConfigSupabase({
        VITE_SUPABASE_URL: "https://abc.supabase.co",
        VITE_SUPABASE_ANON_KEY: jwt({ role: "service_role" }),
      }),
    ).toBeNull();
    erro.mockRestore();
  });
});

describe("caminhoInterno", () => {
  it("aceita caminhos do próprio app", () => {
    expect(caminhoInterno("/historico")).toBe("/historico");
    expect(caminhoInterno("/planejar?modo=treino&data=2026-12-03")).toBe(
      "/planejar?modo=treino&data=2026-12-03",
    );
  });

  it("bloqueia redirecionamento para outros sites", () => {
    const maus = [
      "//evil.com",
      "https://evil.com",
      "/\\evil.com",
      "evil.com",
      "javascript:alert(1)",
    ];
    for (const mau of [...maus, "/ok\nLocation: x"]) expect(caminhoInterno(mau)).toBe("/");
    expect(caminhoInterno(undefined)).toBe("/");
    expect(caminhoInterno(123, "/x")).toBe("/x");
  });

  it("não volta para telas de autenticação (evita laço)", () => {
    expect(caminhoInterno("/entrar")).toBe("/");
    expect(caminhoInterno("/entrar?x=1")).toBe("/");
    expect(caminhoInterno("/redefinir")).toBe("/");
  });
});

describe("mensagemDeErroAuth", () => {
  it("traduz códigos conhecidos", () => {
    expect(mensagemDeErroAuth({ code: "invalid_credentials" })).toBe("E-mail ou senha incorretos.");
    expect(mensagemDeErroAuth({ code: "weak_password" })).toMatch(/senha mais forte/);
    expect(mensagemDeErroAuth({ code: "over_request_rate_limit" })).toMatch(/Muitas tentativas/);
  });

  it("não revela se o e-mail já existe", () => {
    const a = mensagemDeErroAuth({ code: "user_already_exists" });
    expect(a).toBe(mensagemDeErroAuth({ code: "email_exists" }));
    expect(a).toMatch(/Se você já tem cadastro/);
  });

  it("distingue rede fora do ar de erro do servidor e esconde texto técnico", () => {
    expect(
      mensagemDeErroAuth({ name: "AuthRetryableFetchError", message: "Failed to fetch" }),
    ).toMatch(/Sem conexão/);
    expect(mensagemDeErroAuth({ status: 500, message: "boom stack" })).toMatch(/indisponível/);
    expect(mensagemDeErroAuth({ message: "duplicate key value violates constraint" })).not.toMatch(
      /duplicate/,
    );
    expect(mensagemDeErroAuth(null)).toMatch(/Algo deu errado/);
  });
});

describe("validação dos formulários", () => {
  it("login: normaliza o e-mail e exige senha", () => {
    expect(validarLogin({ email: "  Ana@Exemplo.COM ", senha: "x" })).toEqual({
      ok: true,
      dados: { email: "ana@exemplo.com", senha: "x" },
    });
    expect(validarLogin({ email: "ruim", senha: "" })).toEqual({
      ok: false,
      erros: { email: "Informe um e-mail válido.", senha: "Informe sua senha." },
    });
  });

  it("cadastro: senha mínima, máxima e confirmação", () => {
    const base = { email: "a@b.co", senha: "12345678", confirmacao: "12345678" };
    expect(validarCadastro(base).ok).toBe(true);
    expect(validarCadastro({ ...base, senha: "1234567", confirmacao: "1234567" })).toMatchObject({
      ok: false,
      erros: { senha: expect.stringContaining("pelo menos 8") },
    });
    const longa = "x".repeat(73);
    expect(validarCadastro({ ...base, senha: longa, confirmacao: longa }).ok).toBe(false);
    expect(validarCadastro({ ...base, confirmacao: "outra-coisa" })).toEqual({
      ok: false,
      erros: { confirmacao: "As senhas não são iguais." },
    });
  });

  it("recuperação e redefinição", () => {
    expect(validarRecuperacao({ email: "a@b.co" }).ok).toBe(true);
    expect(validarRecuperacao({ email: "" }).ok).toBe(false);
    expect(validarRedefinicao({ senha: "12345678", confirmacao: "12345678" }).ok).toBe(true);
    expect(validarRedefinicao({ senha: "12345678", confirmacao: "1234567x" }).ok).toBe(false);
  });
});

describe("criarServicoAuth", () => {
  const origem = "https://app.test";
  const ok = { data: {}, error: null };
  const montar = (sobrescreve: Partial<Record<keyof AuthLike, unknown>> = {}) => {
    const auth = {
      signInWithPassword: vi.fn().mockResolvedValue(ok),
      signUp: vi.fn().mockResolvedValue({ data: { session: null, user: {} }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      resetPasswordForEmail: vi.fn().mockResolvedValue(ok),
      updateUser: vi.fn().mockResolvedValue(ok),
      ...sobrescreve,
    };
    return { auth, servico: criarServicoAuth(auth as unknown as AuthLike, origem) };
  };

  it("entrar envia e-mail e senha", async () => {
    const { auth, servico } = montar();
    expect(await servico.entrar("a@b.co", "segredo123")).toEqual({ ok: true });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "segredo123",
    });
  });

  it("entrar traduz erro de credenciais", async () => {
    const { servico } = montar({
      signInWithPassword: vi
        .fn()
        .mockResolvedValue({ data: {}, error: { code: "invalid_credentials", status: 400 } }),
    });
    expect(await servico.entrar("a@b.co", "x")).toEqual({
      ok: false,
      erro: "E-mail ou senha incorretos.",
    });
  });

  it("cadastrar sinaliza confirmação por e-mail e define para onde o link volta", async () => {
    const { auth, servico } = montar();
    expect(await servico.cadastrar("a@b.co", "segredo123")).toEqual({
      ok: true,
      precisaConfirmar: true,
    });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "segredo123",
      options: { emailRedirectTo: "https://app.test/entrar" },
    });
  });

  it("cadastrar com sessão imediata não pede confirmação", async () => {
    const { servico } = montar({
      signUp: vi.fn().mockResolvedValue({ data: { session: {}, user: {} }, error: null }),
    });
    expect(await servico.cadastrar("a@b.co", "segredo123")).toEqual({
      ok: true,
      precisaConfirmar: false,
    });
  });

  it("recuperar senha usa a rota /redefinir do app", async () => {
    const { auth, servico } = montar();
    await servico.recuperarSenha("a@b.co");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", {
      redirectTo: "https://app.test/redefinir",
    });
  });

  it("sair encerra só este aparelho", async () => {
    const { auth, servico } = montar();
    await servico.sair();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("converte exceções de rede em mensagem, sem lançar", async () => {
    const queda = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError" });
    const { servico } = montar({ updateUser: vi.fn().mockRejectedValue(queda) });
    expect(await servico.atualizarSenha("novaSenha123")).toEqual({
      ok: false,
      erro: expect.stringContaining("Sem conexão"),
    });
  });
});

describe("sessão", () => {
  const sessao = (email = "a@b.co") => ({ user: { id: "1", email } });
  const memoria = (valor: string | null = null) => ({ getItem: () => valor });
  type Ouvinte = (evento: string, sessao: unknown) => void;
  let ouvinte: Ouvinte | undefined;

  const clienteAuth = (getSession: () => Promise<unknown>) =>
    ({
      onAuthStateChange: (cb: Ouvinte) => {
        ouvinte = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      getSession,
    }) as unknown as Parameters<typeof iniciarSessaoCom>[0];

  beforeEach(() => {
    ouvinte = undefined;
    redefinirSessaoParaTestes({ status: "carregando" });
  });

  it("com sessão guardada fica autenticado", async () => {
    await iniciarSessaoCom(
      clienteAuth(async () => ({ data: { session: sessao() }, error: null })),
      memoria(),
      () => true,
    );
    expect(lerEstadoSessao()).toMatchObject({ status: "autenticado", email: "a@b.co" });
  });

  it("sem sessão e online fica anônimo", async () => {
    await iniciarSessaoCom(
      clienteAuth(async () => ({ data: { session: null }, error: null })),
      memoria(),
      () => true,
    );
    expect(lerEstadoSessao()).toMatchObject({ status: "anonimo", email: null });
  });

  it("offline com token vencido mantém o usuário guardado", async () => {
    const guardado = JSON.stringify({ refresh_token: "r", user: { email: "a@b.co" } });
    await iniciarSessaoCom(
      clienteAuth(async () => ({
        data: { session: null },
        error: { name: "AuthRetryableFetchError" },
      })),
      memoria(guardado),
      () => false,
    );
    expect(lerEstadoSessao()).toMatchObject({ status: "autenticado", email: "a@b.co" });
  });

  it("offline sem nada guardado vai para anônimo", async () => {
    await iniciarSessaoCom(
      clienteAuth(async () => ({ data: { session: null }, error: null })),
      memoria(),
      () => false,
    );
    expect(lerEstadoSessao()).toMatchObject({ status: "anonimo" });
  });

  it("reage a PASSWORD_RECOVERY e SIGNED_OUT", async () => {
    await iniciarSessaoCom(
      clienteAuth(async () => ({ data: { session: null }, error: null })),
      memoria(),
      () => true,
    );
    ouvinte?.("PASSWORD_RECOVERY", sessao());
    expect(lerEstadoSessao()).toMatchObject({ status: "autenticado", recuperandoSenha: true });
    ouvinte?.("SIGNED_OUT", null);
    expect(lerEstadoSessao()).toMatchObject({ status: "anonimo", recuperandoSenha: false });
  });

  it("lerUsuarioGuardado ignora lixo", () => {
    expect(lerUsuarioGuardado(memoria(null))).toBe(false);
    expect(lerUsuarioGuardado(memoria("{quebrado"))).toBe(false);
    expect(lerUsuarioGuardado(memoria(JSON.stringify({ user: { email: "a@b.co" } })))).toBe(false);
    expect(
      lerUsuarioGuardado(memoria(JSON.stringify({ refresh_token: "r", user: {} }))),
    ).toBeNull();
  });
});
