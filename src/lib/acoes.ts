/**
 * Camada de "ações" (equivalente às Server Actions da spec) sobre armazenamento
 * local no navegador. Mantém os contratos { ok, erro } e ResultadoCiclo.
 */
import { useSyncExternalStore } from "react";
import {
  OBSERVACAO_CICLO,
  type DiaCiclo,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
  type RegistroTreino,
  type Resultado,
  type ResultadoCiclo,
} from "./dominio/constantes";
import { adicionarDias, obterDiaSemanaIndice, validarDataIso } from "./dominio/datas";
import { resolverModeloPersonalizado, sanitizarExercicios, sugerirExercicios } from "./dominio/sugestoes";

interface Estado {
  registros_treino: RegistroTreino[];
  modelos_treino: ModeloTreino[];
  ciclo_semanal_dias: DiaCiclo[];
}

const CHAVE = "colafit:v1";

const SEED_CICLO: DiaCiclo[] = [
  { dia_semana: 0, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 1, tipo: "treino", grupos_musculares: ["Peito", "Tríceps"], foco: "geral" },
  { dia_semana: 2, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 3, tipo: "treino", grupos_musculares: ["Costas", "Bíceps"], foco: "geral" },
  { dia_semana: 4, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 5, tipo: "treino", grupos_musculares: ["Pernas", "Abdômen"], foco: "geral" },
  { dia_semana: 6, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
];

const VAZIO: Estado = { registros_treino: [], modelos_treino: [], ciclo_semanal_dias: SEED_CICLO };

let estado: Estado = VAZIO;
let carregado = false;
const ouvintes = new Set<() => void>();

function carregar() {
  if (carregado || typeof window === "undefined") return;
  carregado = true;
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (bruto) estado = { ...VAZIO, ...(JSON.parse(bruto) as Estado) };
  } catch {
    estado = VAZIO;
  }
}

function gravar(novo: Estado) {
  estado = novo;
  window.localStorage.setItem(CHAVE, JSON.stringify(novo));
  revalidarPaginasDeDados();
}

export function revalidarPaginasDeDados() {
  ouvintes.forEach((f) => f());
}

function assinar(f: () => void) {
  carregar();
  ouvintes.add(f);
  f();
  return () => ouvintes.delete(f);
}

export function useDados(): Estado & { pronto: boolean } {
  const s = useSyncExternalStore(
    assinar,
    () => (carregado ? estado : VAZIO),
    () => VAZIO,
  );
  const pronto = useSyncExternalStore(assinar, () => carregado, () => false);
  return { ...s, pronto };
}

const agoraIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const ERRO_BANCO = "Falha de comunicação com o banco de dados local.";

export interface EntradaRegistro {
  data: string;
  dataOriginal?: string | null;
  grupos_musculares: GrupoMuscular[];
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
}

export async function salvarRegistro(e: EntradaRegistro): Promise<Resultado> {
  try {
    carregar();
    if (!validarDataIso(e.data)) return { ok: false, erro: "Informe uma data válida." };
    const exercicios = sanitizarExercicios(e.exercicios);
    if (!exercicios.length) return { ok: false, erro: "Informe ao menos um exercício com nome." };
    if (!e.grupos_musculares.length) return { ok: false, erro: "Selecione o grupo muscular." };
    const existente = estado.registros_treino.find((r) => r.data === e.data);
    const original = e.dataOriginal ? estado.registros_treino.find((r) => r.data === e.dataOriginal) : undefined;
    const base = original ?? existente;
    const novo: RegistroTreino = {
      id: base?.id ?? uuid(),
      data: e.data,
      grupos_musculares: e.grupos_musculares,
      foco: e.foco,
      exercicios,
      observacoes: e.observacoes.trim(),
      criado_em: base?.criado_em ?? agoraIso(),
      atualizado_em: agoraIso(),
    };
    const restantes = estado.registros_treino.filter(
      (r) => r.data !== e.data && !(e.dataOriginal && r.data === e.dataOriginal),
    );
    gravar({ ...estado, registros_treino: [...restantes, novo] });
    return { ok: true };
  } catch {
    return { ok: false, erro: ERRO_BANCO };
  }
}

export async function excluirRegistro(data: string): Promise<Resultado> {
  carregar();
  gravar({ ...estado, registros_treino: estado.registros_treino.filter((r) => r.data !== data) });
  return { ok: true };
}

export async function limparRegistros(): Promise<Resultado> {
  carregar();
  gravar({ ...estado, registros_treino: [] });
  return { ok: true };
}

export async function salvarModelo(nome: string, grupos: GrupoMuscular[], exs: ItemExercicio[]): Promise<Resultado> {
  carregar();
  if (!nome.trim()) return { ok: false, erro: "Informe o nome do modelo." };
  if (!grupos.length) return { ok: false, erro: "Selecione ao menos um grupo muscular." };
  const exercicios = sanitizarExercicios(exs);
  if (!exercicios.length) return { ok: false, erro: "Informe ao menos um exercício com nome." };
  const m: ModeloTreino = { id: uuid(), nome: nome.trim(), grupos_musculares: grupos, exercicios, criado_em: agoraIso() };
  gravar({ ...estado, modelos_treino: [m, ...estado.modelos_treino] });
  return { ok: true };
}

export async function excluirModelo(id: string): Promise<Resultado> {
  carregar();
  gravar({ ...estado, modelos_treino: estado.modelos_treino.filter((m) => m.id !== id) });
  return { ok: true };
}

export async function atualizarDiaCiclo(dia: DiaCiclo): Promise<Resultado> {
  carregar();
  if (dia.dia_semana < 0 || dia.dia_semana > 6) return { ok: false, erro: "Dia da semana inválido." };
  gravar({
    ...estado,
    ciclo_semanal_dias: estado.ciclo_semanal_dias.map((d) => (d.dia_semana === dia.dia_semana ? dia : d)),
  });
  return { ok: true };
}

/** Núcleo puro do ciclo, exportado para testes. */
export function calcularCiclo(
  dataInicio: string,
  semanas: number,
  ciclo: DiaCiclo[],
  registros: RegistroTreino[],
  modelos: ModeloTreino[],
): ResultadoCiclo & { novos: RegistroTreino[] } {
  const falha = (erro: string) => ({ ok: false, criados: 0, jaExistentes: 0, semModelo: 0, erro, novos: [] });
  if (!validarDataIso(dataInicio)) return falha("Data de início inválida.");
  if (!Number.isInteger(semanas) || semanas < 1 || semanas > 26)
    return falha("O número de semanas deve estar entre 1 e 26.");
  if (!ciclo.some((d) => d.tipo === "treino"))
    return falha("O ciclo deve conter ao menos um dia configurado como treino.");
  const ocupadas = new Set(registros.map((r) => r.data));
  const novos: RegistroTreino[] = [];
  let jaExistentes = 0;
  let semModelo = 0;
  for (let i = 0; i < semanas * 7; i++) {
    const data = adicionarDias(dataInicio, i);
    const dia = ciclo.find((d) => d.dia_semana === obterDiaSemanaIndice(data));
    if (!dia || dia.tipo === "descanso") continue;
    if (ocupadas.has(data)) {
      jaExistentes++;
      continue;
    }
    let exercicios: ItemExercicio[] = [];
    if (dia.foco === "personalizado") {
      exercicios = resolverModeloPersonalizado(modelos, dia.grupos_musculares)?.exercicios ?? [];
    } else if (dia.grupos_musculares.length) {
      exercicios = sugerirExercicios(dia.grupos_musculares, dia.foco);
    }
    if (!exercicios.length) {
      semModelo++;
      continue;
    }
    const t = new Date().toISOString();
    novos.push({
      id: crypto.randomUUID(),
      data,
      grupos_musculares: dia.grupos_musculares,
      foco: dia.foco,
      exercicios,
      observacoes: OBSERVACAO_CICLO,
      criado_em: t,
      atualizado_em: t,
    });
  }
  return { ok: true, criados: novos.length, jaExistentes, semModelo, novos };
}

export async function aplicarCiclo(dataInicio: string, semanas: number): Promise<ResultadoCiclo> {
  carregar();
  const { novos, ...res } = calcularCiclo(
    dataInicio,
    semanas,
    estado.ciclo_semanal_dias,
    estado.registros_treino,
    estado.modelos_treino,
  );
  if (res.ok && novos.length) gravar({ ...estado, registros_treino: [...estado.registros_treino, ...novos] });
  return res;
}
