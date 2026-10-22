import { BookmarkPlus, Loader2, Save, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import {
  DESCRICOES_FOCO,
  DIAS_SEMANA_ROTULOS,
  FOCOS,
  INTERVALOS_DESCANSO_SEGUNDOS,
  ROTULOS_FOCO,
  type FocoTreino,
  type ModeloTreino,
} from "@/lib/dominio/constantes";
import { formatarDataPtBr, obterDiaSemanaIndice, validarDataIso } from "@/lib/dominio/datas";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { resolverModeloPersonalizado, sugerirExercicios } from "@/lib/dominio/sugestoes";
import { gruposDoFormulario, type EstadoFormulario } from "@/lib/formulario";
import { salvarModelo, salvarRegistro } from "@/lib/acoes";
import { Mensagem, type Msg } from "./Mensagem";
import { SeletorCombinacao } from "./SeletorCombinacao";
import { TabelaExercicios } from "./TabelaExercicios";

interface Props {
  valor: EstadoFormulario;
  onChange: (parcial: Partial<EstadoFormulario>) => void;
  /** Data do registro em edição; null quando o formulário cria um treino novo. */
  editando: string | null;
  modelos: ModeloTreino[];
  mensagem: Msg;
  onMensagem: (m: Msg) => void;
  /** Chamado depois de um registro salvo com sucesso (recebe a data gravada). */
  onSalvo: (data: string, atualizacao: boolean) => void;
  onCancelarEdicao: () => void;
  /** Foco personalizado sem modelo: leva o usuário até a seção de modelos. */
  onIrParaModelos?: () => void;
}

const CONFIRMA_SUBSTITUICAO =
  "Isso vai substituir os exercícios preenchidos pela sugestão. Continuar?";

export function FormularioTreino({
  valor,
  onChange,
  editando,
  modelos,
  mensagem,
  onMensagem,
  onSalvo,
  onCancelarEdicao,
  onIrParaModelos,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [nomeModelo, setNomeModelo] = useState<string | null>(null);

  const grupos = gruposDoFormulario(valor);
  const temExercicios = valor.exercicios.some((e) => e.nome.trim());
  const duracao = estimarDuracaoMinutos(valor.exercicios, valor.foco);

  const gerarSugestao = () => {
    onMensagem(null);
    if (valor.foco === "personalizado") {
      const r = resolverModeloPersonalizado(modelos, grupos);
      if (!r) {
        onMensagem({
          tipo: "erro",
          texto:
            "Você ainda não tem um modelo salvo para essa combinação exata de grupos. Crie um em “Modelos”.",
        });
        onIrParaModelos?.();
        return;
      }
      if (temExercicios && !window.confirm(CONFIRMA_SUBSTITUICAO)) return;
      onChange({ exercicios: r.exercicios });
      onMensagem({
        tipo: "ok",
        texto:
          r.total > 1
            ? `Havia ${r.total} modelos para essa combinação; usei o mais recente: “${r.modelo.nome}”.`
            : `Modelo “${r.modelo.nome}” aplicado — edite como quiser antes de salvar.`,
      });
      return;
    }
    if (temExercicios && !window.confirm(CONFIRMA_SUBSTITUICAO)) return;
    onChange({ exercicios: sugerirExercicios(grupos, valor.foco) });
    onMensagem({
      tipo: "ok",
      texto: "Treino sugerido gerado — é um ponto de partida, edite como quiser antes de salvar.",
    });
  };

  const salvar = () =>
    startTransition(async () => {
      const atualizacao = editando !== null;
      const r = await salvarRegistro({
        ...valor,
        grupos_musculares: grupos,
        dataOriginal: editando,
      });
      if (!r.ok)
        return onMensagem({ tipo: "erro", texto: r.erro ?? "Não foi possível salvar o treino." });
      onMensagem({
        tipo: "ok",
        texto: `Treino de ${formatarDataPtBr(valor.data)} ${atualizacao ? "atualizado" : "salvo"}.`,
      });
      onSalvo(valor.data, atualizacao);
    });

  const abrirSalvarModelo = () => {
    if (!temExercicios) {
      onMensagem({
        tipo: "erro",
        texto: "Adicione ao menos um exercício antes de salvar como modelo.",
      });
      return;
    }
    onMensagem(null);
    setNomeModelo("");
  };

  const confirmarModelo = () =>
    startTransition(async () => {
      const nome = (nomeModelo ?? "").trim();
      const r = await salvarModelo(nome, grupos, valor.exercicios);
      if (!r.ok)
        return onMensagem({ tipo: "erro", texto: r.erro ?? "Não foi possível salvar o modelo." });
      onMensagem({ tipo: "ok", texto: `Modelo “${nome}” salvo.` });
      setNomeModelo(null);
    });

  return (
    <form
      className="cartao scroll-mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      {editando && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-primary">
          <span>Editando registro de {formatarDataPtBr(editando)}</span>
          <button
            type="button"
            className="shrink-0 font-semibold underline"
            onClick={onCancelarEdicao}
          >
            Cancelar edição
          </button>
        </div>
      )}

      <h2 className="text-2xl font-bold">Treino</h2>

      <div>
        <label className="rotulo" htmlFor="data">
          Data
          {validarDataIso(valor.data) &&
            ` · ${DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(valor.data)]}`}
        </label>
        <input
          id="data"
          type="date"
          required
          className="campo font-mono"
          value={valor.data}
          onChange={(e) => onChange({ data: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <SeletorCombinacao
          id="treino"
          principal={valor.principal}
          combinacao={valor.combinacao}
          onChange={(principal, combinacao) => onChange({ principal, combinacao })}
        />
      </div>

      <div>
        <label className="rotulo" htmlFor="foco">
          Foco do treino
        </label>
        <select
          id="foco"
          className="campo"
          value={valor.foco}
          onChange={(e) => onChange({ foco: e.target.value as FocoTreino })}
        >
          {FOCOS.map((f) => (
            <option key={f} value={f}>
              {ROTULOS_FOCO[f]}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs italic text-muted-foreground">
          {DESCRICOES_FOCO[valor.foco]} Descanso entre séries:{" "}
          <span className="font-mono not-italic">{INTERVALOS_DESCANSO_SEGUNDOS[valor.foco]}s</span>
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-bold">Exercícios</h3>
          <button
            type="button"
            className="btn btn-sm btn-tracejado"
            onClick={gerarSugestao}
            disabled={isPending}
          >
            <Sparkles className="size-4" /> Gerar treino sugerido
          </button>
        </div>
        <TabelaExercicios
          linhas={valor.exercicios}
          onChange={(exercicios) => onChange({ exercicios })}
        />
      </div>

      <div>
        <label className="rotulo" htmlFor="obs">
          Observações
        </label>
        <textarea
          id="obs"
          rows={2}
          className="campo"
          placeholder="Ex: aumentar carga, dor no ombro, treino em casa..."
          value={valor.observacoes}
          onChange={(e) => onChange({ observacoes: e.target.value })}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          Duração estimada
        </span>
        <span className="font-mono text-lg text-primary" aria-live="polite">
          {formatarDuracao(duracao)}
        </span>
      </div>

      {nomeModelo !== null && (
        <div className="space-y-2 rounded-lg border border-dashed p-3">
          <label className="rotulo" htmlFor="nome-modelo">
            Nome do modelo
          </label>
          <input
            id="nome-modelo"
            className="campo"
            placeholder="Ex: Peito Pesado A"
            autoFocus
            value={nomeModelo}
            onChange={(e) => setNomeModelo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                confirmarModelo();
              }
            }}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-primario"
              onClick={confirmarModelo}
              disabled={isPending}
            >
              Salvar modelo
            </button>
            <button
              type="button"
              className="btn btn-sm btn-fantasma"
              onClick={() => setNomeModelo(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <Mensagem msg={mensagem} onFechar={() => onMensagem(null)} />

      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
        <button
          type="button"
          className="btn btn-secundario"
          onClick={abrirSalvarModelo}
          disabled={isPending}
        >
          <BookmarkPlus className="size-4" /> Salvar como modelo
        </button>
        <button type="submit" className="btn btn-primario" disabled={isPending}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}{" "}
          Salvar registro
        </button>
      </div>
    </form>
  );
}
