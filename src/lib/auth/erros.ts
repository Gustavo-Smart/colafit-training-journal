// Traduz erros do Supabase Auth para mensagens claras em português. Nunca expõe o texto
// técnico original ao usuário e evita revelar se um e-mail está cadastrado.

export interface ErroAuthLike {
  code?: string | undefined;
  status?: number | undefined;
  name?: string | undefined;
  message?: string | undefined;
}

const MENSAGEM_CONTA_EXISTENTE =
  "Não foi possível criar a conta com este e-mail. Se você já tem cadastro, entre ou recupere a senha.";

const POR_CODIGO: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed:
    "Confirme seu e-mail antes de entrar. Procure o link na sua caixa de entrada.",
  weak_password: "Escolha uma senha mais forte: use pelo menos 8 caracteres.",
  same_password: "A nova senha precisa ser diferente da atual.",
  over_request_rate_limit: "Muitas tentativas. Aguarde um minuto e tente de novo.",
  over_email_send_rate_limit: "Já enviamos e-mails demais. Aguarde alguns minutos e tente de novo.",
  signup_disabled: "O cadastro de novas contas está desativado no momento.",
  user_banned: "Esta conta está bloqueada.",
  session_expired: "Sua sessão expirou. Entre de novo.",
  session_not_found: "Sua sessão expirou. Entre de novo.",
  reauthentication_needed: "Por segurança, entre de novo para alterar a senha.",
  otp_expired: "Este link expirou. Peça um novo.",
  // Mesma resposta nos dois casos para não revelar quais e-mails já têm conta.
  user_already_exists: MENSAGEM_CONTA_EXISTENTE,
  email_exists: MENSAGEM_CONTA_EXISTENTE,
};

export function mensagemDeErroAuth(erro: ErroAuthLike | null | undefined): string {
  if (!erro) return "Algo deu errado. Tente de novo.";
  if (erro.code && POR_CODIGO[erro.code]) return POR_CODIGO[erro.code]!;
  // Queda de rede: o cliente do Supabase sinaliza como "retryable fetch".
  if (erro.name === "AuthRetryableFetchError" || erro.status === 0 || erro.status === 502) {
    return "Sem conexão com o servidor. Verifique sua internet e tente de novo.";
  }
  if (erro.status === 429) return POR_CODIGO["over_request_rate_limit"]!;
  if (erro.status !== undefined && erro.status >= 500) {
    return "O serviço está indisponível agora. Tente de novo em instantes.";
  }
  return "Não foi possível concluir. Tente de novo.";
}
