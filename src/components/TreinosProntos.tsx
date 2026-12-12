import { ArrowUpRight, BookmarkPlus, Clock } from "lucide-react";
import { salvarModelo } from "@/lib/acoes";
import type { ModeloTreino } from "@/lib/dominio/constantes";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import {
  ROTULO_NIVEL,
  TREINOS_POPULARES,
  exerciciosDoPopular,
  type TreinoPopular,
} from "@/lib/dominio/populares";
import { useState } from "react";
import { Mensagem, type Msg } from "./Mensagem";
import { BadgeGrupo, corGrupo } from "./ui-colafit";

interface Props {
  /** Aplica o treino no editor (mesmo caminho de "Usar no treino" dos modelos). */
  onUsar: (modelo: ModeloTreino) => void;
}

/** O editor e os modelos trabalham com `ModeloTreino`; o treino pronto vira um sem ser gravado. */
const comoModelo = (t: TreinoPopular): ModeloTreino => ({
  id: `pronto:${t.id}`,
  nome: t.nome,
  grupos_musculares: [...t.grupos],
  exercicios: exerciciosDoPopular(t),
  criado_em: "",
});

/**
 * Treinos prontos (divisões clássicas). Dois caminhos curtos: aplicar direto no editor, para
 * ajustar e registrar, ou guardar uma cópia em "Seus modelos" para personalizar depois.
 */
export function TreinosProntos({ onUsar }: Props) {
  // Mensagem própria, junto da lista: "Seus modelos" fica acima e o aviso passaria despercebido.
  const [msg, setMsg] = useState<Msg>(null);
  const guardar = async (t: TreinoPopular) => {
    const r = await salvarModelo(t.nome, t.grupos, exerciciosDoPopular(t));
    setMsg(
      r.ok
        ? { tipo: "ok", texto: `“${t.nome}” guardado em Seus modelos. Edite como quiser.` }
        : { tipo: "erro", texto: r.erro ?? "Não foi possível guardar o treino." },
    );
  };

  return (
    <section className="space-y-3" aria-labelledby="titulo-prontos">
      <h2 id="titulo-prontos" className="text-2xl font-bold">
        Treinos prontos
      </h2>
      <p className="text-sm text-muted-foreground">
        Divisões clássicas para começar rápido. Use no treino de hoje ou guarde nos seus modelos e
        troque os exercícios do seu jeito.
      </p>

      <Mensagem msg={msg} onFechar={() => setMsg(null)} />

      {TREINOS_POPULARES.map((t) => (
        <article
          key={t.id}
          className="cartao cartao-faixa space-y-3"
          style={{ "--faixa": corGrupo(t.grupos[0]!) } as React.CSSProperties}
        >
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="break-words font-sans text-base font-semibold">{t.nome}</h3>
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              {ROTULO_NIVEL[t.nivel]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {t.grupos.map((g) => (
              <BadgeGrupo key={g} grupo={g} />
            ))}
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden />
              {t.exercicios.length} exercícios ·{" "}
              {formatarDuracao(estimarDuracaoMinutos(t.exercicios, "geral"))}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">{t.descricao}</p>

          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer py-2 text-xs text-muted-foreground">
              Ver exercícios
            </summary>
            <ol className="space-y-1 pb-1">
              {t.exercicios.map((e) => (
                <li key={e.nome} className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{e.nome}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {e.series}x{e.repeticoes}
                  </span>
                </li>
              ))}
            </ol>
          </details>

          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-secundario"
              onClick={() => onUsar(comoModelo(t))}
            >
              Usar no treino <ArrowUpRight className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-fantasma ml-auto"
              onClick={() => void guardar(t)}
            >
              <BookmarkPlus className="size-4" aria-hidden /> Guardar nos modelos
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
