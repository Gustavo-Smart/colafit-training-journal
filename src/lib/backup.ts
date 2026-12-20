/**
 * Backup dos dados do app em arquivo JSON (exportar / importar).
 *
 * Como os dados vivem só no aparelho (localStorage), o backup é a única proteção contra
 * perda por limpeza do navegador ou troca de celular. Funções puras: sem DOM, sem estado.
 * Todo arquivo importado é tratado como entrada não confiável e validado com zod.
 */
import { z } from "zod";

import type { Estado } from "./acoes";
import { MAX_CARGA_KG, MAX_REPETICOES, MAX_SERIES_REGISTRADAS } from "./dominio/cargas";
import { FOCOS, GRUPOS_MUSCULARES } from "./dominio/constantes";
import { validarDataIso } from "./dominio/datas";
import { DIAS_ENTRE_BACKUPS } from "./governanca";

export const FORMATO_BACKUP = "colafit-backup";
export const VERSAO_BACKUP = 1;
/** Um backup real tem poucas centenas de KB; acima disso o arquivo não é do app. */
export const LIMITE_BYTES_BACKUP = 5 * 1024 * 1024;

const texto = (max: number) => z.string().max(max);

const serieFeitaSchema = z.object({
  carga: z.number().min(0).max(MAX_CARGA_KG).nullable(),
  repeticoes: z.number().int().min(0).max(MAX_REPETICOES).nullable(),
});

const exercicioSchema = z.object({
  nome: texto(200),
  series: texto(20),
  repeticoes: texto(20),
  // Opcional: backups antigos (sem cargas) continuam válidos.
  series_feitas: z.array(serieFeitaSchema).max(MAX_SERIES_REGISTRADAS).optional(),
});

const gruposSchema = z.array(z.enum(GRUPOS_MUSCULARES)).max(GRUPOS_MUSCULARES.length);

export const registroSchema = z.object({
  id: texto(100).min(1),
  data: z.string().refine(validarDataIso, "data inválida"),
  grupos_musculares: gruposSchema,
  foco: z.enum(FOCOS),
  exercicios: z.array(exercicioSchema).max(100),
  observacoes: texto(5000),
  criado_em: texto(40),
  atualizado_em: texto(40),
});

export const modeloSchema = z.object({
  id: texto(100).min(1),
  nome: texto(200),
  grupos_musculares: gruposSchema,
  exercicios: z.array(exercicioSchema).max(100),
  criado_em: texto(40),
});

export const diaCicloSchema = z.object({
  dia_semana: z.number().int().min(0).max(6),
  tipo: z.enum(["treino", "descanso"]),
  grupos_musculares: gruposSchema,
  foco: z.enum(FOCOS),
  modelo_id: z.string().max(100).optional(),
});

const dadosSchema = z.object({
  registros_treino: z.array(registroSchema).max(20000),
  modelos_treino: z.array(modeloSchema).max(1000),
  ciclo_semanal_dias: z
    .array(diaCicloSchema)
    .length(7)
    .refine((dias) => new Set(dias.map((d) => d.dia_semana)).size === 7, "dias repetidos"),
});

const envelopeSchema = z.object({
  formato: z.literal(FORMATO_BACKUP),
  versao: z.number().int().min(1),
  exportado_em: texto(40),
  dados: dadosSchema,
});

export type DadosBackup = z.infer<typeof dadosSchema>;
export type ArquivoBackup = z.infer<typeof envelopeSchema>;

export interface ResumoImportacao {
  treinosNovos: number;
  treinosAtualizados: number;
  treinosMantidos: number;
  modelosNovos: number;
}

export type ResultadoLeitura = { ok: true; backup: ArquivoBackup } | { ok: false; erro: string };

export function montarBackup(dados: Estado, agora: Date): ArquivoBackup {
  return {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportado_em: agora.toISOString(),
    dados: {
      registros_treino: dados.registros_treino,
      modelos_treino: dados.modelos_treino,
      ciclo_semanal_dias: dados.ciclo_semanal_dias,
    },
  };
}

/** Nome sugerido para o arquivo: colafit-backup-2026-12-03.json (data local do aparelho). */
export function nomeArquivoBackup(agora: Date): string {
  const dois = (n: number) => String(n).padStart(2, "0");
  return `colafit-backup-${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.json`;
}

/** Passou o prazo desde o último backup? Sem backup anterior (`null`), sim. */
export function backupAtrasado(ultimoIso: string | null, agora: Date, dias = DIAS_ENTRE_BACKUPS): boolean {
  if (!ultimoIso) return true;
  const ultimo = new Date(ultimoIso).getTime();
  if (Number.isNaN(ultimo)) return true;
  return agora.getTime() - ultimo >= dias * 24 * 60 * 60 * 1000;
}

/** Dias inteiros desde o último backup, ou `null` se nunca houve (ou a data é inválida). */
export function diasDesdeBackup(ultimoIso: string | null, agora: Date): number | null {
  if (!ultimoIso) return null;
  const ultimo = new Date(ultimoIso).getTime();
  if (Number.isNaN(ultimo)) return null;
  return Math.max(0, Math.floor((agora.getTime() - ultimo) / (24 * 60 * 60 * 1000)));
}

export function lerBackup(conteudo: string): ResultadoLeitura {
  if (conteudo.length > LIMITE_BYTES_BACKUP) {
    return { ok: false, erro: "O arquivo é grande demais para ser um backup do ColaFit." };
  }
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo);
  } catch {
    return { ok: false, erro: "O arquivo não é um JSON válido." };
  }
  if (
    typeof bruto === "object" &&
    bruto !== null &&
    (bruto as { formato?: unknown }).formato !== FORMATO_BACKUP
  ) {
    return { ok: false, erro: "Este arquivo não é um backup do ColaFit." };
  }
  const versao = (bruto as { versao?: unknown } | null)?.versao;
  if (typeof versao === "number" && versao > VERSAO_BACKUP) {
    return {
      ok: false,
      erro: "Este backup foi criado por uma versão mais nova do app. Atualize o ColaFit e tente de novo.",
    };
  }
  const resultado = envelopeSchema.safeParse(bruto);
  if (!resultado.success) {
    return { ok: false, erro: "O backup está incompleto ou corrompido." };
  }
  return { ok: true, backup: resultado.data };
}

/**
 * Mescla o backup nos dados atuais sem apagar nada:
 *  - treinos: um por data (RN-07). Na mesma data vence o mais recentemente atualizado;
 *  - modelos: ids novos são adicionados, os já existentes ficam como estão;
 *  - ciclo semanal: vem do backup (é uma configuração pequena, não um histórico).
 */
export function mesclarBackup(
  atual: Estado,
  backup: DadosBackup,
): { estado: Estado; resumo: ResumoImportacao } {
  const porData = new Map(atual.registros_treino.map((r) => [r.data, r]));
  const resumo: ResumoImportacao = {
    treinosNovos: 0,
    treinosAtualizados: 0,
    treinosMantidos: 0,
    modelosNovos: 0,
  };

  // Se o backup repetir uma data, só o mais recente chega à comparação.
  const doBackup = new Map<string, ArquivoBackup["dados"]["registros_treino"][number]>();
  for (const r of backup.registros_treino) {
    const outro = doBackup.get(r.data);
    if (!outro || r.atualizado_em > outro.atualizado_em) doBackup.set(r.data, r);
  }

  for (const [data, vindo] of doBackup) {
    const local = porData.get(data);
    if (!local) {
      porData.set(data, vindo);
      resumo.treinosNovos++;
    } else if (vindo.atualizado_em > local.atualizado_em) {
      porData.set(data, vindo);
      resumo.treinosAtualizados++;
    } else {
      resumo.treinosMantidos++;
    }
  }

  const idsModelos = new Set(atual.modelos_treino.map((m) => m.id));
  const modelosNovos = backup.modelos_treino.filter((m) => !idsModelos.has(m.id));
  resumo.modelosNovos = modelosNovos.length;

  return {
    estado: {
      registros_treino: [...porData.values()],
      modelos_treino: [...modelosNovos, ...atual.modelos_treino],
      ciclo_semanal_dias: backup.ciclo_semanal_dias,
    },
    resumo,
  };
}

const plural = (n: number, singular: string, pluralForma: string) =>
  `${n} ${n === 1 ? singular : pluralForma}`;

/** Frase para o usuário: "2 treinos novos, 1 treino atualizado e 1 modelo novo." */
export function resumoEmTexto(r: ResumoImportacao): string {
  const partes: string[] = [];
  if (r.treinosNovos) partes.push(plural(r.treinosNovos, "treino novo", "treinos novos"));
  if (r.treinosAtualizados)
    partes.push(plural(r.treinosAtualizados, "treino atualizado", "treinos atualizados"));
  if (r.modelosNovos) partes.push(plural(r.modelosNovos, "modelo novo", "modelos novos"));
  if (!partes.length) return "Nada muda: seus dados já contêm tudo o que está neste backup.";
  const ultimo = partes.pop();
  const lista = partes.length ? `${partes.join(", ")} e ${ultimo}` : ultimo;
  const mantidos = r.treinosMantidos
    ? ` ${plural(r.treinosMantidos, "treino seu já era igual ou mais recente e fica", "treinos seus já eram iguais ou mais recentes e ficam")} como estão.`
    : "";
  return `${lista}.${mantidos}`;
}
