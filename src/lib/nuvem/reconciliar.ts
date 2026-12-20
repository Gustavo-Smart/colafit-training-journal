/**
 * Junta o que está no aparelho com o que veio da nuvem (puro, sem I/O).
 *
 * Regras:
 *  - Pendência `salvar`: o aparelho vence (é uma alteração que ainda não subiu).
 *  - Pendência `apagar`: a linha some, mesmo que ainda exista na nuvem.
 *  - Sem pendência: a nuvem é a verdade. Se a linha sumiu de lá, foi apagada em outro aparelho.
 *  - Primeira sincronização deste aparelho com esta conta: tudo o que há no aparelho sobe e o que
 *    há na nuvem entra (na mesma data de treino, vence o mais recente). O ciclo da nuvem vence
 *    quando existir; o ciclo padrão do aparelho só sobe se a nuvem ainda não tiver um.
 */
import type { Estado } from "../acoes";
import type { DiaCiclo, ModeloTreino, RegistroTreino } from "../dominio/constantes";
import { juntarFila, type Pendencia } from "./fila";

export interface EntradaReconciliacao {
  local: Estado;
  remoto: Estado;
  fila: Pendencia[];
  primeiraSincronizacao: boolean;
}

export interface SaidaReconciliacao {
  estado: Estado;
  /** O que ainda precisa subir. */
  enviar: Pendencia[];
}

const chaveDe = (p: Pendencia) => `${p.tipo}:${p.chave}`;

export function reconciliar({
  local,
  remoto,
  fila,
  primeiraSincronizacao,
}: EntradaReconciliacao): SaidaReconciliacao {
  let pendencias = fila;

  if (primeiraSincronizacao) {
    // Tudo o que já existe no aparelho precisa subir uma vez.
    const iniciais: Pendencia[] = [
      ...local.registros_treino.map((r): Pendencia => ({
        tipo: "registro",
        chave: r.data,
        op: "salvar",
      })),
      ...local.modelos_treino.map((m): Pendencia => ({
        tipo: "modelo",
        chave: m.id,
        op: "salvar",
      })),
    ];
    if (!remoto.ciclo_semanal_dias.length) {
      iniciais.push(
        ...local.ciclo_semanal_dias.map((d): Pendencia => ({
          tipo: "ciclo",
          chave: String(d.dia_semana),
          op: "salvar",
        })),
      );
    }
    pendencias = juntarFila(iniciais, fila);
  }

  const op = new Map(pendencias.map((p) => [chaveDe(p), p.op]));
  const enviar: Pendencia[] = [...pendencias];

  // ---- Registros (um por data)
  const registros = new Map<string, RegistroTreino>();
  for (const r of remoto.registros_treino) registros.set(r.data, r);
  for (const r of local.registros_treino) {
    const estado = op.get(`registro:${r.data}`);
    const naNuvem = registros.get(r.data);
    if (estado === "salvar") {
      // Primeira vez: na mesma data vence o mais recente. Depois: o aparelho tem alteração pendente.
      if (primeiraSincronizacao && naNuvem && naNuvem.atualizado_em > r.atualizado_em) {
        enviar.splice(
          enviar.findIndex((p) => chaveDe(p) === `registro:${r.data}`),
          1,
        );
      } else {
        registros.set(r.data, r);
      }
    }
  }
  for (const p of pendencias)
    if (p.tipo === "registro" && p.op === "apagar") registros.delete(p.chave);

  // ---- Modelos (por id)
  const modelos = new Map<string, ModeloTreino>();
  for (const m of remoto.modelos_treino) modelos.set(m.id, m);
  for (const m of local.modelos_treino) {
    if (op.get(`modelo:${m.id}`) === "salvar") modelos.set(m.id, m);
  }
  for (const p of pendencias) if (p.tipo === "modelo" && p.op === "apagar") modelos.delete(p.chave);

  // ---- Ciclo (7 dias, nunca apagados)
  const ciclo = new Map<number, DiaCiclo>();
  for (const d of remoto.ciclo_semanal_dias) ciclo.set(d.dia_semana, d);
  for (const d of local.ciclo_semanal_dias) {
    const estado = op.get(`ciclo:${d.dia_semana}`);
    if (estado === "salvar") {
      ciclo.set(d.dia_semana, d);
    } else if (!ciclo.has(d.dia_semana)) {
      // A nuvem ainda não tem este dia: mantém o do aparelho e envia.
      ciclo.set(d.dia_semana, d);
      enviar.push({ tipo: "ciclo", chave: String(d.dia_semana), op: "salvar" });
    }
  }

  return {
    estado: {
      registros_treino: [...registros.values()],
      modelos_treino: [...modelos.values()].sort((a, b) => b.criado_em.localeCompare(a.criado_em)),
      ciclo_semanal_dias: [...ciclo.values()].sort((a, b) => a.dia_semana - b.dia_semana),
    },
    enviar: juntarFila([], enviar),
  };
}
