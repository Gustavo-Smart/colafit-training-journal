/** Estado e transições puras do formulário de treino (`/planejar`). */
import {
  criarLinhaVazia,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
  type RegistroTreino,
} from "./dominio/constantes";
import { SOZINHO, combinacaoDosGrupos, gruposDaCombinacao } from "./dominio/combinacoes";

export interface EstadoFormulario {
  data: string;
  principal: GrupoMuscular;
  combinacao: string;
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
}

export const formularioVazio = (data: string): EstadoFormulario => ({
  data,
  principal: "Peito",
  combinacao: SOZINHO,
  foco: "geral",
  exercicios: [criarLinhaVazia()],
  observacoes: "",
});

/** Edição mantém a data/observações; cópia (RF-04) vira um novo registro de hoje, sem observações. */
export function formularioDoRegistro(
  r: RegistroTreino,
  copiar: boolean,
  hoje: string,
): EstadoFormulario {
  return {
    data: copiar ? hoje : r.data,
    principal: r.grupos_musculares[0] ?? "Peito",
    combinacao: combinacaoDosGrupos(r.grupos_musculares),
    foco: r.foco,
    exercicios: r.exercicios.map((e) => ({ ...e })),
    observacoes: copiar ? "" : r.observacoes,
  };
}

/** RF-11: "Usar no treino" preenche grupos e exercícios e força o foco personalizado. */
export function aplicarModelo(atual: EstadoFormulario, m: ModeloTreino): EstadoFormulario {
  return {
    ...atual,
    principal: m.grupos_musculares[0] ?? "Peito",
    combinacao: combinacaoDosGrupos(m.grupos_musculares),
    foco: "personalizado",
    exercicios: m.exercicios.map((e) => ({ ...e })),
  };
}

export const gruposDoFormulario = (f: Pick<EstadoFormulario, "principal" | "combinacao">) =>
  gruposDaCombinacao(f.principal, f.combinacao);
