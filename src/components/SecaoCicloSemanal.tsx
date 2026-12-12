import { ChevronDown, Loader2, Moon, Repeat2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  DIAS_SEMANA_ROTULOS,
  FOCOS,
  ORDEM_EXIBICAO_SEMANA,
  ROTULOS_FOCO,
  type DiaCiclo,
  type FocoTreino,
  type ResultadoCiclo,
} from "@/lib/dominio/constantes";
import { combinacaoDosGrupos, gruposDaCombinacao } from "@/lib/dominio/combinacoes";
import { MAX_SEMANAS, MIN_SEMANAS, limitarSemanas } from "@/lib/dominio/ciclo";
import { adicionarDias, formatarDataPtBr, obterDataHojeLocal } from "@/lib/dominio/datas";
import { aplicarCiclo, atualizarDiaCiclo, useDados } from "@/lib/acoes";
import { Mensagem, type Msg } from "./Mensagem";
import { SeletorCombinacao } from "./SeletorCombinacao";

const plural = (n: number, singular: string, pluralForma: string) =>
  `${n} ${n === 1 ? singular : pluralForma}`;

function resumoDoCiclo(r: ResultadoCiclo, inicio: string, semanas: number): string {
  const fim = adicionarDias(inicio, semanas * 7 - 1);
  const partes = [
    `${plural(r.criados, "treino criado", "treinos criados")} entre ${formatarDataPtBr(inicio)} e ${formatarDataPtBr(fim)}`,
    `${plural(r.jaExistentes, "dia ignorado (já tinha treino)", "dias ignorados (já tinham treino)")}`,
    `${plural(r.semModelo, "dia sem modelo/sugestão", "dias sem modelo/sugestão")}`,
  ];
  return partes.join(" · ");
}

export function SecaoCicloSemanal() {
  const { ciclo_semanal_dias, modelos_treino } = useDados();
  const [inicio, setInicio] = useState("");
  const [semanas, setSemanas] = useState(String(4));
  const [msg, setMsg] = useState<Msg>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => setInicio(obterDataHojeLocal()), []);

  const temTreino = ciclo_semanal_dias.some((d) => d.tipo === "treino");

  const atualizar = (dia: DiaCiclo, p: Partial<DiaCiclo>) =>
    startTransition(async () => {
      const r = await atualizarDiaCiclo({ ...dia, ...p });
      if (!r.ok) setMsg({ tipo: "erro", texto: r.erro ?? "Não foi possível atualizar o dia." });
    });

  const gerar = () => {
    const qtd = limitarSemanas(parseInt(semanas, 10));
    setSemanas(String(qtd));
    startTransition(async () => {
      const r = await aplicarCiclo(inicio, qtd);
      setMsg(
        r.ok
          ? { tipo: "ok", texto: resumoDoCiclo(r, inicio, qtd) }
          : { tipo: "erro", texto: r.erro ?? "Não foi possível gerar o ciclo." },
      );
    });
  };

  return (
    <section className="space-y-3" aria-labelledby="titulo-ciclo">
      <h2 id="titulo-ciclo" className="text-2xl font-bold">
        Sua semana, no ritmo certo.
      </h2>
      <p className="text-sm text-muted-foreground">
        Defina o padrão fixo da semana e depois gere os treinos repetindo esse padrão. Dias que já
        têm registro nunca são sobrescritos.
      </p>

      <div>
        {ORDEM_EXIBICAO_SEMANA.map((idx) => {
          const dia = ciclo_semanal_dias.find((d) => d.dia_semana === idx);
          if (!dia) return null;
          const nome = DIAS_SEMANA_ROTULOS[idx] ?? "";
          const principal = dia.grupos_musculares[0] ?? "Peito";
          const combinacao = combinacaoDosGrupos(dia.grupos_musculares);
          const treino = dia.tipo === "treino";
          const modelo = dia.modelo_id
            ? modelos_treino.find((m) => m.id === dia.modelo_id)
            : undefined;
          return (
            <details key={idx} className="ciclo-dia" open={idx === 1 || undefined}>
              <summary className="flex min-h-11 items-center gap-3">
                <span className="w-9 shrink-0 font-display text-lg font-bold uppercase">
                  {nome.slice(0, 3)}
                </span>
                <span className={`min-w-0 flex-1 text-sm ${treino ? "" : "text-muted-foreground"}`}>
                  {treino
                    ? modelo
                      ? `Modelo: ${modelo.nome}`
                      : dia.grupos_musculares.join(" + ")
                    : "Descanso"}
                </span>
                {treino ? (
                  <ChevronDown
                    className="seta-detalhe size-4 shrink-0 text-muted-foreground transition-transform"
                    aria-hidden
                  />
                ) : (
                  <Moon className="size-4 text-muted-foreground" aria-hidden />
                )}
              </summary>
              <div className="space-y-3 pb-2 pt-3">
                <div className="flex items-center gap-3">
                  <span className="w-24 text-xs text-muted-foreground">Tipo do dia</span>
                  <select
                    aria-label={`Tipo de ${nome}`}
                    className="campo flex-1"
                    value={dia.tipo}
                    onChange={(e) => atualizar(dia, { tipo: e.target.value as DiaCiclo["tipo"] })}
                  >
                    <option value="treino">Treino</option>
                    <option value="descanso">Descanso</option>
                  </select>
                </div>
                {treino && modelos_treino.length > 0 && (
                  <div className="flex items-center gap-3">
                    <span className="w-24 text-xs text-muted-foreground">Modelo</span>
                    <select
                      aria-label={`Modelo de ${nome}`}
                      className="campo flex-1"
                      value={modelo?.id ?? ""}
                      onChange={(e) => {
                        const { modelo_id: _antigo, ...resto } = dia;
                        const escolhido = modelos_treino.find((m) => m.id === e.target.value);
                        void atualizar(
                          resto,
                          escolhido
                            ? { modelo_id: escolhido.id, grupos_musculares: escolhido.grupos_musculares }
                            : {},
                        );
                      }}
                    >
                      <option value="">Nenhum (usar sugestão)</option>
                      {modelos_treino.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {treino && !modelo && (
                  <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                    <SeletorCombinacao
                      id={`ciclo-${idx}`}
                      compacto
                      principal={principal}
                      combinacao={combinacao}
                      onChange={(p, c) =>
                        atualizar(dia, { grupos_musculares: gruposDaCombinacao(p, c) })
                      }
                    />
                    <select
                      aria-label={`Foco de ${nome}`}
                      className="campo h-11 px-2 min-[360px]:col-span-2"
                      value={dia.foco}
                      onChange={(e) => atualizar(dia, { foco: e.target.value as FocoTreino })}
                    >
                      {FOCOS.map((f) => (
                        <option key={f} value={f}>
                          {ROTULOS_FOCO[f]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </details>
          );
        })}
      </div>

      <div className="cartao mt-6 space-y-4">
        <h3 className="text-2xl font-bold">Aplicar padrão semanal</h3>
        <p className="text-xs text-muted-foreground">Dias que já têm registro são preservados.</p>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="ciclo-inicio">
              Gerar a partir de
            </label>
            <input
              id="ciclo-inicio"
              type="date"
              className="campo font-mono"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="ciclo-semanas">
              Semanas ({MIN_SEMANAS}–{MAX_SEMANAS})
            </label>
            <input
              id="ciclo-semanas"
              type="text"
              inputMode="numeric"
              className="campo font-mono"
              value={semanas}
              onChange={(e) => setSemanas(e.target.value.replace(/\D/g, ""))}
              onBlur={() => setSemanas(String(limitarSemanas(parseInt(semanas, 10))))}
            />
          </div>
        </div>
        {!temTreino && (
          <p className="text-sm text-muted-foreground">
            Marque ao menos um dia da semana como treino para gerar.
          </p>
        )}
        <button
          type="button"
          className="btn btn-primario w-full"
          disabled={isPending || !temTreino}
          onClick={gerar}
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Repeat2 className="size-4" aria-hidden />
          )}{" "}
          <span>Gerar treinos do padrão semanal</span>
        </button>
        <Mensagem msg={msg} />
      </div>
    </section>
  );
}
