/**
 * Versões do sistema (critério 3, versionamento): voltar o SISTEMA a um ponto conhecido. Os
 * dados não voltam por aqui; para eles existem o backup e o registro de alterações.
 *
 * Cada versão aponta para um commit do git. Para marcá-la pelo nome:
 *   git tag -a v1.0.0-faixa-marrom -m "Faixa Marrom: nuvem, registro, versões e backup" <commit>
 * Para voltar o sistema a ela: `git checkout <etiqueta>` (ou republicar esse commit no Lovable).
 */
export interface VersaoDoSistema {
  /** Etiqueta do git, ex.: "v1.0.0". */
  versao: string;
  /** Nome pelo qual a versão é lembrada. */
  nome: string;
  /** AAAA-MM-DD */
  data: string;
  resumo: string;
  /** Último commit da versão. `null` = ainda não commitada. */
  commit: string | null;
  /** Ponto seguro para onde voltar se algo quebrar hoje. */
  pontoDeRetorno?: boolean;
}

/** Da mais nova para a mais antiga. */
export const VERSOES: readonly VersaoDoSistema[] = [
  {
    versao: "v1.0.0",
    nome: "faixa-marrom",
    data: "2026-12-20",
    resumo:
      "Dados na nuvem por usuário com acesso restrito ao dono, registro de alterações, lista de versões, privacidade e exclusão de conta, backup datado com lembrete semanal.",
    commit: null,
  },
  {
    versao: "v0.4.0",
    nome: "catalogo-e-cargas",
    data: "2026-12-12",
    resumo:
      "Catálogo de exercícios da API wger, treinos prontos e carga/repetições por série no treino ao vivo.",
    commit: "00024f6",
    pontoDeRetorno: true,
  },
  {
    versao: "v0.3.0",
    nome: "pwa-login-backup",
    data: "2026-12-03",
    resumo:
      "App instalável (PWA), backup em arquivo JSON, login com e-mail e senha e Lovable Cloud.",
    commit: "8cd7197",
  },
  {
    versao: "v0.2.0",
    nome: "treino-ao-vivo-3d",
    data: "2026-10-22",
    resumo: "Treino ao vivo com cronômetro e movimentos 3D animados para cada exercício.",
    commit: "c4b374b",
  },
  {
    versao: "v0.1.0",
    nome: "diario-local",
    data: "2026-10-22",
    resumo:
      "Primeira versão: calendário, planejar treinos, histórico, modelos e ciclo semanal, tudo no aparelho.",
    commit: "54b6ad9",
  },
];

export const VERSAO_ATUAL = VERSOES[0]!;
