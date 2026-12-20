/**
 * Conversão entre as linhas do banco e os tipos do app (puro, sem I/O).
 *
 * O que vem do banco passa pelos mesmos schemas do backup: linha fora do formato é descartada
 * em vez de quebrar a tela.
 */
import { diaCicloSchema, modeloSchema, registroSchema } from "../backup";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "../dominio/constantes";

/** O banco devolve "2026-12-20T10:00:00+00:00"; o app compara textos, então todos viram ISO "Z". */
function iso(valor: unknown): string {
  const d = new Date(String(valor));
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

export interface LinhaRegistro {
  user_id: string;
  data: string;
  id: string;
  grupos_musculares: string[];
  foco: string;
  exercicios: unknown;
  observacoes: string;
  criado_em: string;
  atualizado_em: string;
}

export interface LinhaModelo {
  user_id: string;
  id: string;
  nome: string;
  grupos_musculares: string[];
  exercicios: unknown;
  criado_em: string;
}

export interface LinhaCiclo {
  user_id: string;
  dia_semana: number;
  tipo: string;
  grupos_musculares: string[];
  foco: string;
  modelo_id: string | null;
}

export const registroParaLinha = (r: RegistroTreino, userId: string): LinhaRegistro => ({
  user_id: userId,
  data: r.data,
  id: r.id,
  grupos_musculares: r.grupos_musculares,
  foco: r.foco,
  exercicios: r.exercicios,
  observacoes: r.observacoes,
  criado_em: r.criado_em,
  atualizado_em: r.atualizado_em,
});

export const modeloParaLinha = (m: ModeloTreino, userId: string): LinhaModelo => ({
  user_id: userId,
  id: m.id,
  nome: m.nome,
  grupos_musculares: m.grupos_musculares,
  exercicios: m.exercicios,
  criado_em: m.criado_em,
});

export const cicloParaLinha = (d: DiaCiclo, userId: string): LinhaCiclo => ({
  user_id: userId,
  dia_semana: d.dia_semana,
  tipo: d.tipo,
  grupos_musculares: d.grupos_musculares,
  foco: d.foco,
  modelo_id: d.modelo_id ?? null,
});

export function linhaParaRegistro(l: Partial<LinhaRegistro>): RegistroTreino | null {
  const r = registroSchema.safeParse({
    id: l.id,
    data: typeof l.data === "string" ? l.data.slice(0, 10) : l.data,
    grupos_musculares: l.grupos_musculares,
    foco: l.foco,
    exercicios: l.exercicios,
    observacoes: l.observacoes,
    criado_em: iso(l.criado_em),
    atualizado_em: iso(l.atualizado_em),
  });
  return r.success ? (r.data as RegistroTreino) : null;
}

export function linhaParaModelo(l: Partial<LinhaModelo>): ModeloTreino | null {
  const r = modeloSchema.safeParse({
    id: l.id,
    nome: l.nome,
    grupos_musculares: l.grupos_musculares,
    exercicios: l.exercicios,
    criado_em: iso(l.criado_em),
  });
  return r.success ? (r.data as ModeloTreino) : null;
}

export function linhaParaCiclo(l: Partial<LinhaCiclo>): DiaCiclo | null {
  const r = diaCicloSchema.safeParse({
    dia_semana: l.dia_semana,
    tipo: l.tipo,
    grupos_musculares: l.grupos_musculares,
    foco: l.foco,
    ...(l.modelo_id ? { modelo_id: l.modelo_id } : {}),
  });
  return r.success ? (r.data as DiaCiclo) : null;
}
