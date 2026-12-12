import {
  OBSERVACAO_CICLO,
  type DiaCiclo,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
  type FocoTreino,
  type ResultadoCiclo,
} from "./constantes";
import { adicionarDias, obterDiaSemanaIndice, validarDataIso } from "./datas";
import { resolverModeloPersonalizado, sugerirExercicios } from "./sugestoes";

export const MIN_SEMANAS = 1;
export const MAX_SEMANAS = 26;

/** Treino a ser criado pelo ciclo; id e carimbos de tempo ficam a cargo da camada de persistência. */
export interface TreinoDoCiclo {
  data: string;
  grupos_musculares: GrupoMuscular[];
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
}

export function limitarSemanas(valor: number): number {
  if (!Number.isFinite(valor)) return MIN_SEMANAS;
  return Math.min(MAX_SEMANAS, Math.max(MIN_SEMANAS, Math.trunc(valor)));
}

/**
 * Núcleo puro do "Gerar treinos do padrão semanal" (RF-14, RN-10, RN-11).
 * Só preenche lacunas: datas que já têm treino nunca são tocadas.
 */
export function calcularCiclo(
  dataInicio: string,
  semanas: number,
  ciclo: DiaCiclo[],
  datasOcupadas: ReadonlySet<string>,
  modelos: ModeloTreino[],
): ResultadoCiclo & { novos: TreinoDoCiclo[] } {
  const falha = (erro: string) => ({
    ok: false,
    criados: 0,
    jaExistentes: 0,
    semModelo: 0,
    erro,
    novos: [],
  });
  if (!validarDataIso(dataInicio)) return falha("Data de início inválida.");
  if (!Number.isInteger(semanas) || semanas < MIN_SEMANAS || semanas > MAX_SEMANAS)
    return falha(`O número de semanas deve estar entre ${MIN_SEMANAS} e ${MAX_SEMANAS}.`);
  if (!ciclo.some((d) => d.tipo === "treino"))
    return falha("O ciclo deve conter ao menos um dia configurado como treino.");

  const novos: TreinoDoCiclo[] = [];
  let jaExistentes = 0;
  let semModelo = 0;
  for (let i = 0; i < semanas * 7; i++) {
    const data = adicionarDias(dataInicio, i);
    const dia = ciclo.find((d) => d.dia_semana === obterDiaSemanaIndice(data));
    if (!dia || dia.tipo === "descanso") continue;
    if (datasOcupadas.has(data)) {
      jaExistentes++;
      continue;
    }
    let exercicios: ItemExercicio[] = [];
    let grupos = dia.grupos_musculares;
    const modelo = dia.modelo_id ? modelos.find((m) => m.id === dia.modelo_id) : undefined;
    if (modelo) {
      exercicios = modelo.exercicios.map((e) => ({ ...e }));
      grupos = modelo.grupos_musculares;
    } else if (dia.foco === "personalizado") {
      exercicios = resolverModeloPersonalizado(modelos, dia.grupos_musculares)?.exercicios ?? [];
    } else if (dia.grupos_musculares.length) {
      exercicios = sugerirExercicios(dia.grupos_musculares, dia.foco);
    }
    if (!exercicios.length) {
      semModelo++;
      continue;
    }
    novos.push({
      data,
      grupos_musculares: grupos,
      foco: dia.foco,
      exercicios,
      observacoes: OBSERVACAO_CICLO,
    });
  }
  return { ok: true, criados: novos.length, jaExistentes, semModelo, novos };
}
