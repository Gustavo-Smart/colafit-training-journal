import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, Flag, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { registrarSeries, useDados } from "@/lib/acoes";
import { resumoSeries, ultimasSeries } from "@/lib/dominio/cargas";
import {
  finalizar,
  formatarCronometro,
  iniciarSessao,
  lerSessao,
  medir,
  pausar,
  retomar,
  type SessaoTreino,
} from "@/lib/dominio/cronometro";
import { ROTULOS_FOCO } from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDataHojeLocal, validarDataIso } from "@/lib/dominio/datas";
import { Cabecalho } from "@/components/ui-colafit";
import { MotionInline } from "@/components/motion/MotionInline";
import { RegistroCargas } from "@/components/RegistroCargas";

interface Busca {
  data?: string;
}

export const Route = createFileRoute("/treino")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const d = s["data"];
    return typeof d === "string" && validarDataIso(d) ? { data: d } : {};
  },
  head: () => ({
    meta: [
      { title: "Treino ao vivo — ColaFit" },
      {
        name: "description",
        content: "Cronômetro do treino com tempo total, descanso entre pausas e motions 3D.",
      },
    ],
  }),
  component: PaginaTreino,
});

const chaveSessao = (data: string) => `colafit:treino-ao-vivo:${data}`;

function lerSessaoSalva(data: string): SessaoTreino | null {
  try {
    const bruto = window.localStorage.getItem(chaveSessao(data));
    return bruto ? lerSessao(JSON.parse(bruto)) : null;
  } catch {
    return null;
  }
}

function gravarSessao(data: string, sessao: SessaoTreino | null) {
  try {
    if (sessao) window.localStorage.setItem(chaveSessao(data), JSON.stringify(sessao));
    else window.localStorage.removeItem(chaveSessao(data));
  } catch {
    // Sem armazenamento (modo privado, cota cheia): o cronômetro segue só em memória.
  }
}

/** Sessão do dia, persistida para sobreviver a recarregar a página ou trocar de aba. */
function useSessao(data: string) {
  const [sessao, setSessao] = useState<SessaoTreino | null>(null);
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    setSessao(data ? lerSessaoSalva(data) : null);
  }, [data]);

  const emAndamento = sessao !== null && sessao.fim === null;
  useEffect(() => {
    if (!emAndamento) return;
    setAgora(Date.now());
    const id = window.setInterval(() => setAgora(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [emAndamento]);

  const aplicar = useCallback(
    (transicao: (s: SessaoTreino, t: number) => SessaoTreino) => {
      setSessao((atual) => {
        if (!atual) return atual;
        const t = Date.now();
        const nova = transicao(atual, t);
        gravarSessao(data, nova);
        setAgora(t);
        return nova;
      });
    },
    [data],
  );

  const iniciar = useCallback(() => {
    const t = Date.now();
    const nova = iniciarSessao(t);
    gravarSessao(data, nova);
    setAgora(t);
    setSessao(nova);
  }, [data]);

  const reiniciar = useCallback(() => {
    gravarSessao(data, null);
    setSessao(null);
  }, [data]);

  return {
    sessao,
    medidas: sessao ? medir(sessao, agora) : null,
    iniciar,
    pausar: () => aplicar(pausar),
    retomar: () => aplicar(retomar),
    finalizar: () => aplicar(finalizar),
    reiniciar,
  };
}

function Metrica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="px-1 py-2 text-center">
      <p className="font-mono text-base font-medium tabular-nums">{valor}</p>
      <p className="mt-1.5 text-[10px] uppercase tracking-wider opacity-70">{rotulo}</p>
    </div>
  );
}

function PaginaTreino() {
  const { data: dataBusca } = Route.useSearch();
  const { registros_treino, pronto } = useDados();
  // A data local só existe no cliente; evita divergência de hidratação com o SSR.
  const [hoje, setHoje] = useState("");
  useEffect(() => setHoje(obterDataHojeLocal()), []);
  const data = dataBusca ?? hoje;

  const registro = useMemo(
    () => registros_treino.find((r) => r.data === data),
    [registros_treino, data],
  );
  // Guarda a posição original: as cargas são gravadas pelo índice em `registro.exercicios`.
  const itens = useMemo(
    () =>
      (registro?.exercicios ?? [])
        .map((e, indiceOriginal) => ({ e, indiceOriginal }))
        .filter(({ e }) => e.nome.trim() !== ""),
    [registro],
  );
  const exercicios = useMemo(() => itens.map(({ e }) => e), [itens]);

  const {
    sessao,
    medidas,
    iniciar,
    pausar: pausarTreino,
    retomar: retomarTreino,
    finalizar: finalizarTreino,
    reiniciar,
  } = useSessao(data);
  const [indice, setIndice] = useState(0);
  const posicaoAtual = Math.min(indice, exercicios.length - 1);
  const atual = exercicios[posicaoAtual];
  const indiceOriginalAtual = itens[posicaoAtual]?.indiceOriginal ?? 0;
  const anterior = useMemo(
    () => (atual && data ? ultimasSeries(registros_treino, atual.nome, data) : null),
    [registros_treino, atual, data],
  );

  if (!data || !pronto) {
    return (
      <>
        <Cabecalho titulo="Treino" />
        <div className="pagina-conteudo">
          <div className="cartao h-48 animate-pulse" aria-hidden />
        </div>
      </>
    );
  }

  if (!registro || exercicios.length === 0) {
    return (
      <>
        <Cabecalho titulo="Treino" subtitulo={formatarDataPtBr(data)} />
        <div className="pagina-conteudo">
          <section className="cartao space-y-3">
            <p className="text-sm text-muted-foreground">Nenhum treino registrado para este dia.</p>
            <div className="flex gap-2">
              <Link to="/" className="btn btn-sm btn-secundario">
                Voltar ao início
              </Link>
              <Link
                to="/planejar"
                search={{ modo: "treino", data }}
                className="btn btn-sm btn-primario"
              >
                Registrar treino
              </Link>
            </div>
          </section>
        </div>
      </>
    );
  }

  const estado = medidas?.estado;

  return (
    <>
      <Cabecalho
        titulo={registro.grupos_musculares.join(" + ")}
        contexto="Treino ao vivo"
        subtitulo={`${formatarDataPtBr(data)} · ${ROTULOS_FOCO[registro.foco]}`}
        data={data}
      />
      <main className="pagina-conteudo">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 text-xs text-muted-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Voltar ao diário
        </Link>
        <section className="space-y-3" aria-label="Cronômetro do treino">
          <div className="relogio-treino space-y-4">
            <div>
              <p className="rotulo mb-0">
                {estado === "finalizado"
                  ? "Treino finalizado"
                  : estado === "descansando"
                    ? "Em descanso"
                    : sessao
                      ? "Tempo total"
                      : "Pronto para começar"}
              </p>
              <p
                className="my-3 break-all font-mono text-5xl font-medium leading-tight tracking-tight tabular-nums min-[390px]:text-6xl"
                role="timer"
                aria-label="Tempo total do treino"
              >
                {formatarCronometro(medidas?.total ?? 0)}
              </p>
            </div>
            {estado === "descansando" && medidas && (
              <div
                className="rounded-xl bg-primary px-3 py-3 text-primary-foreground"
                aria-live="polite"
              >
                <p className="text-xs font-medium">Descansando</p>
                <p className="mt-1 font-mono text-3xl tabular-nums">
                  {formatarCronometro(medidas.descansoAtual)}
                </p>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 border-t border-current/20 pt-3">
              <Metrica rotulo="Treinando" valor={formatarCronometro(medidas?.ativo ?? 0)} />
              <Metrica rotulo="Descanso" valor={formatarCronometro(medidas?.descanso ?? 0)} />
              <Metrica rotulo="Pausas" valor={String(sessao?.pausas ?? 0)} />
            </div>
          </div>
          {!sessao || !medidas ? (
            <button type="button" className="btn btn-primario w-full" onClick={iniciar}>
              <Play className="size-4" aria-hidden /> Iniciar treino
            </button>
          ) : estado === "finalizado" ? (
            <button type="button" className="btn btn-secundario w-full" onClick={reiniciar}>
              <RotateCcw className="size-4" aria-hidden /> Zerar e começar de novo
            </button>
          ) : (
            <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-[1fr_auto]">
              <button
                type="button"
                className="btn btn-primario"
                onClick={estado === "descansando" ? retomarTreino : pausarTreino}
              >
                {estado === "descansando" ? (
                  <Play className="size-4" aria-hidden />
                ) : (
                  <Pause className="size-4" aria-hidden />
                )}
                {estado === "descansando" ? "Retomar treino" : "Pausar e descansar"}
              </button>
              <button
                type="button"
                className="btn btn-secundario"
                onClick={finalizarTreino}
                aria-label="Finalizar treino"
              >
                <Flag className="size-4" aria-hidden /> Finalizar
              </button>
            </div>
          )}
        </section>

        {atual && (
          <section className="cartao space-y-4" aria-label="Exercício atual">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-secundario size-10 p-0"
                aria-label="Exercício anterior"
                disabled={indice <= 0}
                onClick={() => setIndice((i) => Math.max(i - 1, 0))}
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 flex-1 text-center">
                <p className="rotulo mb-0">
                  Exercício {Math.min(indice, exercicios.length - 1) + 1} de {exercicios.length}
                </p>
                <h2 className="my-2 break-words font-display text-2xl font-bold leading-tight">
                  {atual.nome.trim()}
                </h2>
                <p className="font-mono text-xs text-muted-foreground">
                  {atual.series || "3"} × {atual.repeticoes || "—"}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-secundario size-10 p-0"
                aria-label="Próximo exercício"
                disabled={indice >= exercicios.length - 1}
                onClick={() => setIndice((i) => Math.min(i + 1, exercicios.length - 1))}
              >
                <ChevronRight className="size-5" />
              </button>
            </div>

            <RegistroCargas
              key={`${data}:${indiceOriginalAtual}:${atual.nome}`}
              exercicio={atual}
              anterior={anterior}
              onSalvar={(series) => void registrarSeries(data, indiceOriginalAtual, series)}
            />

            <MotionInline key={atual.nome} nome={atual.nome} />
          </section>
        )}

        <section aria-label="Lista de exercícios">
          <h3 className="mb-3 text-2xl font-bold">Seu treino</h3>
          <ol className="divide-y divide-border">
            {exercicios.map((e, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => setIndice(i)}
                  aria-current={i === indice ? "true" : undefined}
                  className={`flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm ${
                    i === indice ? "font-semibold text-primary" : ""
                  }`}
                >
                  <span className="w-5 shrink-0 font-mono text-xs text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {e.nome}
                    {e.series_feitas && resumoSeries(e.series_feitas) && (
                      <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                        {resumoSeries(e.series_feitas)}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {e.series || "3"} × {e.repeticoes || "—"}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
