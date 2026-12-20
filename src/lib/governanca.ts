/**
 * Governança e limites (critério 6): o que o sistema guarda sobre a pessoa, e por quê.
 * A tela Minha conta mostra esta lista; mexer aqui sem mexer no banco é mentir para o usuário,
 * por isso o teste confere os campos pessoais do banco com esta lista.
 */
export interface DadoPessoal {
  dado: string;
  onde: string;
  paraQue: string;
  quemVe: string;
  /** Pode conter assunto de saúde ou texto livre. */
  sensivel?: boolean;
}

export const DADOS_PESSOAIS: readonly DadoPessoal[] = [
  {
    dado: "E-mail",
    onde: "Conta (Supabase Auth)",
    paraQue: "Entrar na conta e receber o link de recuperar a senha.",
    quemVe: "Só você. Outras contas não enxergam.",
  },
  {
    dado: "Senha",
    onde: "Conta (Supabase Auth)",
    paraQue: "Provar que a conta é sua.",
    quemVe: "Ninguém: fica só como hash e o app nunca a lê.",
  },
  {
    dado: "Treinos: datas, exercícios, cargas e repetições",
    onde: "Tabela registros_treino",
    paraQue: "É o diário em si: histórico, calendário e cargas anteriores.",
    quemVe: "Só você (regra de acesso no banco).",
  },
  {
    dado: "Observações do treino (texto livre)",
    onde: "Tabela registros_treino",
    paraQue: "Anotar como foi o treino.",
    quemVe: "Só você. É o campo mais sensível: pode ter dor, lesão ou outro assunto de saúde.",
    sensivel: true,
  },
  {
    dado: "Modelos e ciclo semanal",
    onde: "Tabelas modelos_treino e ciclo_semanal_dias",
    paraQue: "Reaproveitar treinos e gerar o ciclo em lote.",
    quemVe: "Só você.",
  },
  {
    dado: "Registro de alterações",
    onde: "Tabela registro_alteracoes",
    paraQue: "Mostrar quem mudou o quê e quando; guarda a cópia de antes e depois.",
    quemVe: "Só você, e só para leitura: nem você apaga ou edita.",
    sensivel: true,
  },
];

/** Quanto tempo sem backup já é tempo demais (dias). O lembrete semanal usa este valor. */
export const DIAS_ENTRE_BACKUPS = 7;
