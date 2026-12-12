import { ArrowUpRight, Bookmark, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  criarLinhaVazia,
  type GrupoMuscular,
  type ItemExercicio,
  type ModeloTreino,
} from "@/lib/dominio/constantes";
import { SOZINHO, gruposDaCombinacao, rotuloCombinacao } from "@/lib/dominio/combinacoes";
import { excluirModelo, salvarModelo, useDados } from "@/lib/acoes";
import { BadgeGrupo, corGrupo } from "./ui-colafit";
import { Mensagem, type Msg } from "./Mensagem";
import { SeletorCombinacao } from "./SeletorCombinacao";
import { TabelaExercicios } from "./TabelaExercicios";
import { TreinosProntos } from "./TreinosProntos";

interface Props {
  onUsar: (modelo: ModeloTreino) => void;
}

export function SecaoModelos({ onUsar }: Props) {
  const { modelos_treino } = useDados();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [principal, setPrincipal] = useState<GrupoMuscular>("Peito");
  const [combinacao, setCombinacao] = useState(SOZINHO);
  const [exercicios, setExercicios] = useState<ItemExercicio[]>([criarLinhaVazia()]);
  const [msg, setMsg] = useState<Msg>(null);

  const abrirOuFechar = () => {
    setMsg(null);
    setCriando((c) => !c);
  };

  const criar = async () => {
    const r = await salvarModelo(nome, gruposDaCombinacao(principal, combinacao), exercicios);
    if (!r.ok)
      return setMsg({ tipo: "erro", texto: r.erro ?? "Não foi possível salvar o modelo." });
    setMsg({ tipo: "ok", texto: `Modelo “${nome.trim()}” criado.` });
    setNome("");
    setExercicios([criarLinhaVazia()]);
    setCriando(false);
  };

  return (
    <section className="scroll-mt-4 space-y-3" aria-labelledby="titulo-modelos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-modelos" className="text-2xl font-bold">
          Seus modelos
        </h2>
        <button
          type="button"
          className="btn btn-sm btn-secundario"
          onClick={abrirOuFechar}
          aria-expanded={criando}
        >
          <Plus className="size-4" /> Novo modelo
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        Seus treinos favoritos, prontos para repetir. Também alimentam o foco “Personalizado” e o
        ciclo semanal.
      </p>

      {criando && (
        <div className="cartao space-y-3">
          <div>
            <label className="rotulo" htmlFor="modelo-nome">
              Nome do modelo
            </label>
            <input
              id="modelo-nome"
              className="campo"
              placeholder="Ex: Peito Pesado A"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <SeletorCombinacao
              id="modelo"
              principal={principal}
              combinacao={combinacao}
              onChange={(p, c) => {
                setPrincipal(p);
                setCombinacao(c);
              }}
            />
          </div>
          <TabelaExercicios linhas={exercicios} onChange={setExercicios} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-primario flex-1" onClick={() => void criar()}>
              Salvar modelo
            </button>
            <button type="button" className="btn btn-fantasma" onClick={abrirOuFechar}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <Mensagem msg={msg} onFechar={() => setMsg(null)} />

      {!modelos_treino.length && !criando && (
        <div className="cartao space-y-3 py-8 text-center">
          <Bookmark className="mx-auto size-7 text-primary" aria-hidden />
          <h3 className="text-2xl font-bold">Seus modelos começam aqui.</h3>
          <p className="text-sm text-muted-foreground">
            Nenhum modelo salvo ainda. Crie seu primeiro treino reutilizável.
          </p>
        </div>
      )}

      {modelos_treino.map((m) => (
        <article
          key={m.id}
          className="cartao cartao-faixa space-y-4"
          style={
            {
              "--faixa": m.grupos_musculares[0] ? corGrupo(m.grupos_musculares[0]) : undefined,
            } as React.CSSProperties
          }
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="break-words font-sans text-base font-semibold">{m.nome}</h3>
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              {m.exercicios.length} exercícios
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {m.grupos_musculares.map((g) => (
              <BadgeGrupo key={g} grupo={g} />
            ))}
            <span className="sr-only">{rotuloCombinacao(m.grupos_musculares)}</span>
          </div>
          <p className="break-words text-sm leading-relaxed text-muted-foreground">
            {m.exercicios.map((e) => `${e.nome} — ${e.series}x${e.repeticoes}`).join(" · ")}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm btn-secundario" onClick={() => onUsar(m)}>
              Usar no treino <ArrowUpRight className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-fantasma ml-auto hover:text-destructive"
              aria-label={`Excluir o modelo ${m.nome}`}
              onClick={() =>
                window.confirm(`Excluir o modelo “${m.nome}”?`) && void excluirModelo(m.id)
              }
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </article>
      ))}

      <div className="pt-4">
        <TreinosProntos onUsar={onUsar} />
      </div>
    </section>
  );
}
