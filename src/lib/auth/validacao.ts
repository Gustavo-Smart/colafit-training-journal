import { z } from "zod";

/** O Supabase (bcrypt) ignora o que passa de 72 caracteres, então o limite evita falsa sensação de segurança. */
export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Informe seu e-mail.")
  .max(254, "E-mail longo demais.")
  .email("Informe um e-mail válido.");

const senhaNova = z
  .string()
  .min(SENHA_MIN, `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`)
  .max(SENHA_MAX, `A senha pode ter no máximo ${SENHA_MAX} caracteres.`);

const loginSchema = z.object({
  email,
  senha: z.string().min(1, "Informe sua senha.").max(SENHA_MAX),
});
const recuperarSchema = z.object({ email });
const cadastroSchema = z
  .object({ email, senha: senhaNova, confirmacao: z.string() })
  .refine((v) => v.senha === v.confirmacao, {
    path: ["confirmacao"],
    message: "As senhas não são iguais.",
  });
const redefinirSchema = z
  .object({ senha: senhaNova, confirmacao: z.string() })
  .refine((v) => v.senha === v.confirmacao, {
    path: ["confirmacao"],
    message: "As senhas não são iguais.",
  });

export type ErrosDeCampo = Partial<Record<"email" | "senha" | "confirmacao", string>>;
export type ResultadoValidacao<T> = { ok: true; dados: T } | { ok: false; erros: ErrosDeCampo };

function validar<T>(schema: z.ZodType<T>, entrada: unknown): ResultadoValidacao<T> {
  const r = schema.safeParse(entrada);
  if (r.success) return { ok: true, dados: r.data };
  const erros: ErrosDeCampo = {};
  for (const problema of r.error.issues) {
    const campo = problema.path[0];
    if ((campo === "email" || campo === "senha" || campo === "confirmacao") && !erros[campo]) {
      erros[campo] = problema.message;
    }
  }
  return { ok: false, erros };
}

export const validarLogin = (e: unknown) => validar(loginSchema, e);
export const validarCadastro = (e: unknown) => validar(cadastroSchema, e);
export const validarRecuperacao = (e: unknown) => validar(recuperarSchema, e);
export const validarRedefinicao = (e: unknown) => validar(redefinirSchema, e);
