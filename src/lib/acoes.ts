/**
 * Camada de "ações" (equivalente às Server Actions da spec) sobre armazenamento
 * local no navegador (localStorage). Mantém os contratos { ok, erro } e ResultadoCiclo.
 *
 * Toda regra de negócio vive em `./dominio`; aqui só há persistência, ids e carimbos de tempo.
 * Trocar o armazenamento por Supabase significa reimplementar `lerEstado`/`gravar`
 * e as ações abaixo, sem tocar no domínio nem na UI.
 */
import { useSyncExternalStore } from "react";
import {
  type DiaCiclo,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
  type RegistroTreino,
  type Resultado,
  type ResultadoCiclo,
  type SerieFeita,
} from "./dominio/constantes";
import { normalizarSeries, semSeriesFeitas } from "./dominio/cargas";
import { calcularCiclo } from "./dominio/ciclo";
import { validarDataIso } from "./dominio/datas";
import { sanitizarExercicios } from "./dominio/sugestoes";
import { mesclarBackup, type DadosBackup, type ResumoImportacao } from "./backup";
import { diferencas, type Pendencia } from "./nuvem/fila";

export interface Estado {
  registros_treino: RegistroTreino[];
  modelos_treino: ModeloTreino[];
  ciclo_semanal_dias: DiaCiclo[];
}

const CHAVE = "colafit:v1";
const ERRO_BANCO = "Falha de comunicação com o banco de dados local.";

const CICLO_PADRAO: DiaCiclo[] = [
  { dia_semana: 0, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 1, tipo: "treino", grupos_musculares: ["Peito", "Tríceps"], foco: "geral" },
  { dia_semana: 2, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 3, tipo: "treino", grupos_musculares: ["Costas", "Bíceps"], foco: "geral" },
  { dia_semana: 4, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
  { dia_semana: 5, tipo: "treino", grupos_musculares: ["Pernas", "Abdômen"], foco: "geral" },
  { dia_semana: 6, tipo: "descanso", grupos_musculares: ["Peito"], foco: "geral" },
];

const VAZIO: Estado = {
  registros_treino: [],
  modelos_treino: [],
  ciclo_semanal_dias: CICLO_PADRAO,
};

let estado: Estado = VAZIO;
let carregado = false;
const ouvintes = new Set<() => void>();

function lerEstado(): Estado {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    return bruto ? { ...VAZIO, ...(JSON.parse(bruto) as Partial<Estado>) } : VAZIO;
  } catch {
    return VAZIO;
  }
}

function carregar() {
  if (carregado || typeof window === "undefined") return;
  carregado = true;
  estado = lerEstado();
  // Mantém abas abertas em sincronia.
  window.addEventListener("storage", (e) => {
    if (e.key !== CHAVE) return;
    estado = lerEstado();
    revalidarPaginasDeDados();
  });
}

/** Quem quer saber o que mudou em cada gravação (a sincronização com a nuvem). */
let observador: ((mudancas: Pendencia[]) => void) | null = null;

/** Registra o observador de mudanças locais. Devolve a função que o remove. */
export function observarMudancas(f: (mudancas: Pendencia[]) => void): () => void {
  observador = f;
  return () => {
    if (observador === f) observador = null;
  };
}

/** Persiste primeiro; só atualiza a memória se o armazenamento aceitar (cota cheia, modo privado...). */
function gravar(novo: Estado) {
  window.localStorage.setItem(CHAVE, JSON.stringify(novo));
  const antes = estado;
  estado = novo;
  if (observador) {
    const mudancas = diferencas(antes, novo);
    if (mudancas.length) observador(mudancas);
  }
  revalidarPaginasDeDados();
}

/** Aplica o que veio da nuvem. Não gera pendências: senão o que desceu voltaria a subir. */
export function aplicarEstadoDaNuvem(novo: Estado) {
  carregar();
  window.localStorage.setItem(CHAVE, JSON.stringify(novo));
  estado = novo;
  revalidarPaginasDeDados();
}

/** Apaga os dados deste aparelho (troca de conta, exclusão de conta). Não vai para a nuvem. */
export function limparDadosLocais() {
  aplicarEstadoDaNuvem({ ...VAZIO, ciclo_semanal_dias: CICLO_PADRAO.map((d) => ({ ...d })) });
}

export function revalidarPaginasDeDados() {
  ouvintes.forEach((f) => f());
}

/** Volta ao estado inicial (ciclo padrão, sem treinos nem modelos). Usado em testes. */
export function redefinirDadosLocais() {
  carregar();
  gravar({ ...VAZIO, ciclo_semanal_dias: CICLO_PADRAO.map((d) => ({ ...d })) });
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
  const pronto = useSyncExternalStore(
    assinar,
    () => carregado,
    () => false,
  );
  return { ...s, pronto };
}

const agoraIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

/** Executa uma mutação garantindo o contrato { ok, erro } mesmo diante de falhas de armazenamento. */
async function executar(operacao: () => Resultado): Promise<Resultado> {
  try {
    carregar();
    return operacao();
  } catch (erro) {
    console.error("[colafit] falha na persistência local", erro);
    return { ok: false, erro: ERRO_BANCO };
  }
}

export interface EntradaRegistro {
  data: string;
  dataOriginal?: string | null;
  grupos_musculares: GrupoMuscular[];
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
}

export function salvarRegistro(e: EntradaRegistro): Promise<Resultado> {
  return executar(() => {
    if (!validarDataIso(e.data)) return { ok: false, erro: "Informe uma data válida." };
    const exercicios = sanitizarExercicios(e.exercicios);
    if (!exercicios.length) return { ok: false, erro: "Informe ao menos um exercício com nome." };
    if (!e.grupos_musculares.length) return { ok: false, erro: "Selecione o grupo muscular." };

    const existente = estado.registros_treino.find((r) => r.data === e.data);
    const original = e.dataOriginal
      ? estado.registros_treino.find((r) => r.data === e.dataOriginal)
      : undefined;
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
    // RN-07/RN-08: um registro por data; trocar a data remove a anterior na mesma gravação.
    const restantes = estado.registros_treino.filter(
      (r) => r.data !== e.data && !(e.dataOriginal && r.data === e.dataOriginal),
    );
    gravar({ ...estado, registros_treino: [...restantes, novo] });
    return { ok: true };
  });
}

/**
 * Grava o que foi feito em cada série de um exercício do treino de `data` (carga em kg e
 * repetições). `indice` é a posição do exercício em `registro.exercicios`. Só mexe nesse
 * exercício; séries em branco no fim são descartadas e, sem nada informado, as cargas somem.
 */
export function registrarSeries(
  data: string,
  indice: number,
  series: Partial<SerieFeita>[],
): Promise<Resultado> {
  return executar(() => {
    const registro = estado.registros_treino.find((r) => r.data === data);
    const exercicio = registro?.exercicios[indice];
    if (!registro || !exercicio) return { ok: false, erro: "Treino ou exercício não encontrado." };

    const feitas = normalizarSeries(series);
    const { series_feitas: _antigas, ...resto } = exercicio;
    const atualizado: ItemExercicio = feitas ? { ...resto, series_feitas: feitas } : resto;
    const novo: RegistroTreino = {
      ...registro,
      exercicios: registro.exercicios.map((e, i) => (i === indice ? atualizado : e)),
      atualizado_em: agoraIso(),
    };
    gravar({
      ...estado,
      registros_treino: estado.registros_treino.map((r) => (r.data === data ? novo : r)),
    });
    return { ok: true };
  });
}

export function excluirRegistro(data: string): Promise<Resultado> {
  return executar(() => {
    gravar({ ...estado, registros_treino: estado.registros_treino.filter((r) => r.data !== data) });
    return { ok: true };
  });
}

/** Desfaz uma exclusão: devolve o registro intacto (mesmo id e carimbos), sem sobrescrever a data se já foi reutilizada. */
export function restaurarRegistro(registro: RegistroTreino): Promise<Resultado> {
  return executar(() => {
    if (estado.registros_treino.some((r) => r.data === registro.data))
      return { ok: false, erro: "Já existe um treino nessa data." };
    gravar({ ...estado, registros_treino: [...estado.registros_treino, registro] });
    return { ok: true };
  });
}

export function limparRegistros(): Promise<Resultado> {
  return executar(() => {
    gravar({ ...estado, registros_treino: [] });
    return { ok: true };
  });
}

export function salvarModelo(
  nome: string,
  grupos: GrupoMuscular[],
  exs: ItemExercicio[],
): Promise<Resultado> {
  return executar(() => {
    if (!nome.trim()) return { ok: false, erro: "Informe o nome do modelo." };
    if (!grupos.length) return { ok: false, erro: "Selecione ao menos um grupo muscular." };
    // Cargas são do dia em que foram feitas: um modelo guarda só o plano.
    const exercicios = sanitizarExercicios(exs).map(semSeriesFeitas);
    if (!exercicios.length) return { ok: false, erro: "Informe ao menos um exercício com nome." };
    const modelo: ModeloTreino = {
      id: uuid(),
      nome: nome.trim(),
      grupos_musculares: grupos,
      exercicios,
      criado_em: agoraIso(),
    };
    gravar({ ...estado, modelos_treino: [modelo, ...estado.modelos_treino] });
    return { ok: true };
  });
}

export function excluirModelo(id: string): Promise<Resultado> {
  return executar(() => {
    gravar({ ...estado, modelos_treino: estado.modelos_treino.filter((m) => m.id !== id) });
    return { ok: true };
  });
}

export function atualizarDiaCiclo(dia: DiaCiclo): Promise<Resultado> {
  return executar(() => {
    if (dia.dia_semana < 0 || dia.dia_semana > 6)
      return { ok: false, erro: "Dia da semana inválido." };
    gravar({
      ...estado,
      ciclo_semanal_dias: estado.ciclo_semanal_dias.map((d) =>
        d.dia_semana === dia.dia_semana ? dia : d,
      ),
    });
    return { ok: true };
  });
}

export async function aplicarCiclo(dataInicio: string, semanas: number): Promise<ResultadoCiclo> {
  try {
    carregar();
    const { novos, ...resultado } = calcularCiclo(
      dataInicio,
      semanas,
      estado.ciclo_semanal_dias,
      new Set(estado.registros_treino.map((r) => r.data)),
      estado.modelos_treino,
    );
    if (resultado.ok && novos.length) {
      const t = agoraIso();
      const criados: RegistroTreino[] = novos.map((n) => ({
        ...n,
        id: uuid(),
        criado_em: t,
        atualizado_em: t,
      }));
      gravar({ ...estado, registros_treino: [...estado.registros_treino, ...criados] });
    }
    return resultado;
  } catch (erro) {
    console.error("[colafit] falha ao aplicar o ciclo semanal", erro);
    return { ok: false, criados: 0, jaExistentes: 0, semModelo: 0, erro: ERRO_BANCO };
  }
}

/** Cópia dos dados atuais (para exportar o backup). */
export function obterDados(): Estado {
  carregar();
  return estado;
}

/** Aplica um backup já validado (ver `lerBackup`) mesclando-o aos dados atuais. */
export async function importarBackup(
  backup: DadosBackup,
): Promise<{ ok: boolean; erro?: string; resumo?: ResumoImportacao }> {
  try {
    carregar();
    const { estado: novo, resumo } = mesclarBackup(estado, backup);
    gravar(novo);
    return { ok: true, resumo };
  } catch (erro) {
    console.error("[colafit] falha ao importar o backup", erro);
    return { ok: false, erro: ERRO_BANCO };
  }
}
