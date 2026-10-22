import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Sparkles, Trash2, Save, BookmarkPlus, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  DESCRICOES_FOCO,
  DIAS_SEMANA_ROTULOS,
  FOCOS,
  GRUPOS_MUSCULARES,
  INTERVALOS_DESCANSO_SEGUNDOS,
  ORDEM_EXIBICAO_SEMANA,
  ROTULOS_FOCO,
  type DiaCiclo,
  type FocoTreino,
  type GrupoMuscular,
  type ItemExercicio,
  type ResultadoCiclo,
} from "@/lib/dominio/constantes";
import { combinacaoDosGrupos, gruposDaCombinacao, obterCombinacoesValidas, SOZINHO } from "@/lib/dominio/combinacoes";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { formatarDataPtBr, obterDataHojeLocal, obterDiaSemanaIndice, validarDataIso } from "@/lib/dominio/datas";
import { resolverModeloPersonalizado, sugerirExercicios } from "@/lib/dominio/sugestoes";
import {
  aplicarCiclo,
  atualizarDiaCiclo,
  excluirModelo,
  salvarModelo,
  salvarRegistro,
  useDados,
} from "@/lib/acoes";
import { BadgeGrupo, Cabecalho } from "@/components/ui-colafit";

interface Busca {
  data?: string;
  copiar?: 1;
  modo?: "treino" | "ciclo";
}

export const Route = createFileRoute("/planejar")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const b: Busca = {};
    const d = s["data"], c = s["copiar"], m = s["modo"];
    if (typeof d === "string" && validarDataIso(d)) b.data = d;
    if (c === 1 || c === "1") b.copiar = 1;
    if (m === "treino" || m === "ciclo") b.modo = m;
    return b;
  },
  head: () => ({
    meta: [
      { title: "Planejar — Diário de Treino" },
      { name: "description", content: "Registre treinos, gere sugestões, salve modelos e configure seu ciclo semanal." },
      { property: "og:title", content: "Planejar — Diário de Treino" },
      { property: "og:description", content: "Treino avulso, modelos reutilizáveis e ciclo semanal em um só lugar." },
    ],
  }),
  component: Planejar,
});

const linhaVazia = (): ItemExercicio => ({ nome: "", series: "", repeticoes: "" });

interface FormState {
  data: string;
  principal: GrupoMuscular;
  combinacao: string;
  foco: FocoTreino;
  exercicios: ItemExercicio[];
  observacoes: string;
}

const novoForm = (data: string): FormState => ({
  data,
  principal: "Peito",
  combinacao: SOZINHO,
  foco: "geral",
  exercicios: [linhaVazia()],
  observacoes: "",
});

type Msg = { tipo: "ok" | "erro"; texto: string } | null;

function Planejar() {
  const busca = Route.useSearch();
  const navigate = useNavigate();
  const dados = useDados();
  const [form, setForm] = useState<FormState>(() => novoForm(busca.data ?? ""));
  const [editando, setEditando] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [isPending, startTransition] = useTransition();
  const cicloRef = useRef<HTMLElement>(null);
  const topoRef = useRef<HTMLElement>(null);

  // Inicializa o formulário a partir da URL depois que os dados locais carregam
  useEffect(() => {
    if (!dados.pronto) return;
    const hoje = obterDataHojeLocal();
    const r = busca.data ? dados.registros_treino.find((x) => x.data === busca.data) : undefined;
    if (r) {
      setForm({
        data: busca.copiar ? hoje : r.data,
        principal: r.grupos_musculares[0] ?? "Peito",
        combinacao: combinacaoDosGrupos(r.grupos_musculares),
        foco: r.foco,
        exercicios: r.exercicios.map((e) => ({ ...e })),
        observacoes: busca.copiar ? "" : r.observacoes,
      });
      setEditando(busca.copiar ? null : r.data);
    } else {
      setForm(novoForm(busca.data ?? hoje));
      setEditando(null);
    }
    setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados.pronto, busca.data, busca.copiar]);

  useEffect(() => {
    if (busca.modo === "ciclo") cicloRef.current?.scrollIntoView({ behavior: "smooth" });
    if (busca.modo === "treino") topoRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [busca.modo, dados.pronto]);

  const grupos = gruposDaCombinacao(form.principal, form.combinacao);
  const duracao = estimarDuracaoMinutos(form.exercicios, form.foco);
  const set = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));
  const temDados = form.exercicios.some((e) => e.nome.trim());

  const gerarSugestao = () => {
    setMsg(null);
    if (form.foco === "personalizado") {
      const r = resolverModeloPersonalizado(dados.modelos_treino, grupos);
      if (!r) return setMsg({ tipo: "erro", texto: "Nenhum modelo salvo com essa combinação de grupos. Crie um modelo abaixo." });
      if (temDados && !window.confirm("Substituir os exercícios preenchidos pela sugestão?")) return;
      set({ exercicios: r.exercicios });
      setMsg({
        tipo: "ok",
        texto: r.total > 1 ? `${r.total} modelos compatíveis; usado o mais recente: "${r.modelo.nome}".` : `Modelo "${r.modelo.nome}" carregado.`,
      });
      return;
    }
    if (temDados && !window.confirm("Substituir os exercícios preenchidos pela sugestão?")) return;
    set({ exercicios: sugerirExercicios(grupos, form.foco) });
  };

  const salvar = () =>
    startTransition(async () => {
      const r = await salvarRegistro({ ...form, grupos_musculares: grupos, dataOriginal: editando });
      if (!r.ok) return setMsg({ tipo: "erro", texto: r.erro ?? "Erro ao salvar." });
      setMsg({ tipo: "ok", texto: `Treino de ${formatarDataPtBr(form.data)} salvo.` });
      setForm(novoForm(obterDataHojeLocal()));
      setEditando(null);
      if (busca.data) void navigate({ to: "/planejar", search: {}, replace: true });
    });

  const salvarComoModelo = () => {
    const nome = window.prompt("Nome do modelo:");
    if (!nome) return;
    startTransition(async () => {
      const r = await salvarModelo(nome, grupos, form.exercicios);
      setMsg(r.ok ? { tipo: "ok", texto: `Modelo "${nome}" salvo.` } : { tipo: "erro", texto: r.erro ?? "Erro." });
    });
  };

  const atualizarLinha = (i: number, p: Partial<ItemExercicio>) =>
    set({ exercicios: form.exercicios.map((e, j) => (j === i ? { ...e, ...p } : e)) });

  return (
    <>
      <Cabecalho titulo="Planejar" subtitulo="Treino avulso, modelos e ciclo semanal." />
      <div className="space-y-6 px-4">
        <section ref={topoRef} className="cartao scroll-mt-4 space-y-4">
          {editando && (
            <div className="flex items-center justify-between rounded-lg bg-primary/15 px-3 py-2 text-sm text-primary">
              Editando registro de {formatarDataPtBr(editando)}
              <Link to="/planejar" search={{}} className="font-semibold underline">Cancelar edição</Link>
            </div>
          )}
          <h2 className="text-2xl font-bold">Treino</h2>
          <div>
            <label className="rotulo" htmlFor="data">
              Data {validarDataIso(form.data) && `· ${DIAS_SEMANA_ROTULOS[obterDiaSemanaIndice(form.data)]}`}
            </label>
            <input id="data" type="date" className="campo font-mono" value={form.data} onChange={(e) => set({ data: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="rotulo" htmlFor="principal">Grupo principal</label>
              <select
                id="principal"
                className="campo"
                value={form.principal}
                onChange={(e) => {
                  const g = e.target.value as GrupoMuscular;
                  set({ principal: g, combinacao: obterCombinacoesValidas(g).includes(form.combinacao) ? form.combinacao : SOZINHO });
                }}
              >
                {GRUPOS_MUSCULARES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="combinacao">Combinação</label>
              <select id="combinacao" className="campo" value={form.combinacao} onChange={(e) => set({ combinacao: e.target.value })}>
                {obterCombinacoesValidas(form.principal).map((c) => (
                  <option key={c} value={c}>{c === SOZINHO ? "Sozinho" : `+ ${c}`}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="rotulo" htmlFor="foco">Foco</label>
            <select id="foco" className="campo" value={form.foco} onChange={(e) => set({ foco: e.target.value as FocoTreino })}>
              {FOCOS.map((f) => <option key={f} value={f}>{ROTULOS_FOCO[f]}</option>)}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              {DESCRICOES_FOCO[form.foco]} Descanso: <span className="font-mono">{INTERVALOS_DESCANSO_SEGUNDOS[form.foco]}s</span>
            </p>
          </div>

          <button className="btn btn-secundario w-full" onClick={gerarSugestao} disabled={isPending}>
            <Sparkles className="size-4" /> Gerar treino sugerido
          </button>

          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_3.5rem_4.5rem_2rem] gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Exercício</span><span>Séries</span><span>Reps</span><span />
            </div>
            {form.exercicios.map((e, i) => (
              <div key={i} className="grid grid-cols-[1fr_3.5rem_4.5rem_2rem] gap-2">
                <input className="campo" placeholder="Nome" aria-label={`Exercício ${i + 1}`} value={e.nome} onChange={(ev) => atualizarLinha(i, { nome: ev.target.value })} />
                <input className="campo px-2 text-center font-mono" placeholder="3" inputMode="numeric" value={e.series} onChange={(ev) => atualizarLinha(i, { series: ev.target.value })} />
                <input className="campo px-2 text-center font-mono" placeholder="10-12" value={e.repeticoes} onChange={(ev) => atualizarLinha(i, { repeticoes: ev.target.value })} />
                <button className="btn btn-fantasma p-0" aria-label="Remover exercício" onClick={() => set({ exercicios: form.exercicios.filter((_, j) => j !== i) })}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <button className="btn btn-sm btn-fantasma" onClick={() => set({ exercicios: [...form.exercicios, linhaVazia()] })}>
              <Plus className="size-4" /> Exercício
            </button>
          </div>

          <div>
            <label className="rotulo" htmlFor="obs">Observações</label>
            <textarea id="obs" rows={2} className="campo" value={form.observacoes} onChange={(e) => set({ observacoes: e.target.value })} />
          </div>

          <div className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Duração estimada</span>
            <span className="font-mono text-lg text-primary">{formatarDuracao(duracao)}</span>
          </div>

          {msg && <p className={msg.tipo === "ok" ? "mensagem-ok" : "mensagem-erro"}>{msg.texto}</p>}

          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-secundario" onClick={salvarComoModelo} disabled={isPending}>
              <BookmarkPlus className="size-4" /> Salvar como modelo
            </button>
            <button className="btn btn-primario" onClick={salvar} disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Salvar registro
            </button>
          </div>
        </section>

        <SecaoModelos
          onUsar={(gs, exs) => {
            setForm((f) => ({ ...f, principal: gs[0] ?? "Peito", combinacao: combinacaoDosGrupos(gs), foco: "personalizado", exercicios: exs.map((e) => ({ ...e })) }));
            setMsg({ tipo: "ok", texto: "Modelo carregado no formulário." });
            topoRef.current?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <section ref={cicloRef} className="scroll-mt-4">
          <SecaoCicloSemanal />
        </section>
      </div>
    </>
  );
}

function SecaoModelos({ onUsar }: { onUsar: (g: GrupoMuscular[], e: ItemExercicio[]) => void }) {
  const { modelos_treino } = useDados();
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [principal, setPrincipal] = useState<GrupoMuscular>("Peito");
  const [comb, setComb] = useState(SOZINHO);
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<Msg>(null);

  const criar = async () => {
    const exs = texto.split("\n").map((l) => {
      const [n, s, r] = l.split(";").map((x) => x?.trim() ?? "");
      return { nome: n ?? "", series: s ?? "", repeticoes: r ?? "" };
    });
    const r = await salvarModelo(nome, gruposDaCombinacao(principal, comb), exs);
    if (!r.ok) return setMsg({ tipo: "erro", texto: r.erro ?? "Erro." });
    setMsg({ tipo: "ok", texto: "Modelo criado." });
    setNome("");
    setTexto("");
    setCriando(false);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Modelos</h2>
        <button className="btn btn-sm btn-secundario" onClick={() => setCriando((c) => !c)}>
          <Plus className="size-4" /> Novo modelo
        </button>
      </div>
      {criando && (
        <div className="cartao space-y-3">
          <input className="campo" placeholder="Nome (ex: Peito Pesado A)" value={nome} onChange={(e) => setNome(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <select className="campo" value={principal} onChange={(e) => {
              const g = e.target.value as GrupoMuscular;
              setPrincipal(g);
              if (!obterCombinacoesValidas(g).includes(comb)) setComb(SOZINHO);
            }}>
              {GRUPOS_MUSCULARES.map((g) => <option key={g}>{g}</option>)}
            </select>
            <select className="campo" value={comb} onChange={(e) => setComb(e.target.value)}>
              {obterCombinacoesValidas(principal).map((c) => <option key={c} value={c}>{c === SOZINHO ? "Sozinho" : `+ ${c}`}</option>)}
            </select>
          </div>
          <textarea
            className="campo font-mono text-xs"
            rows={4}
            placeholder={"Um por linha: nome; séries; reps\nSupino reto; 4; 8-12"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <button className="btn btn-primario w-full" onClick={() => void criar()}>Salvar modelo</button>
        </div>
      )}
      {msg && <p className={msg.tipo === "ok" ? "mensagem-ok" : "mensagem-erro"}>{msg.texto}</p>}
      {!modelos_treino.length && !criando && (
        <p className="text-sm text-muted-foreground">Nenhum modelo salvo. Use "Salvar como modelo" ou crie um novo.</p>
      )}
      {modelos_treino.map((m) => (
        <div key={m.id} className="cartao space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold">{m.nome}</h3>
            <span className="ml-auto font-mono text-xs text-muted-foreground">{m.exercicios.length} exercícios</span>
          </div>
          <div className="flex flex-wrap gap-1.5">{m.grupos_musculares.map((g) => <BadgeGrupo key={g} grupo={g} />)}</div>
          <div className="flex gap-2">
            <button className="btn btn-sm btn-secundario" onClick={() => onUsar(m.grupos_musculares, m.exercicios)}>Usar no treino</button>
            <button
              className="btn btn-sm btn-fantasma ml-auto"
              aria-label="Excluir modelo"
              onClick={() => window.confirm(`Excluir o modelo "${m.nome}"?`) && void excluirModelo(m.id)}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

function SecaoCicloSemanal() {
  const { ciclo_semanal_dias } = useDados();
  const [inicio, setInicio] = useState("");
  const [semanas, setSemanas] = useState(4);
  const [res, setRes] = useState<ResultadoCiclo | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => setInicio(obterDataHojeLocal()), []);

  const atualizar = (dia: DiaCiclo, p: Partial<DiaCiclo>) => startTransition(async () => { await atualizarDiaCiclo({ ...dia, ...p }); });

  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Ciclo semanal</h2>
      <div className="space-y-2">
        {ORDEM_EXIBICAO_SEMANA.map((idx) => {
          const dia = ciclo_semanal_dias.find((d) => d.dia_semana === idx);
          if (!dia) return null;
          const principal = dia.grupos_musculares[0] ?? "Peito";
          const comb = combinacaoDosGrupos(dia.grupos_musculares);
          const treino = dia.tipo === "treino";
          return (
            <div key={idx} className={`cartao space-y-2 p-3 ${treino ? "" : "opacity-70"}`}>
              <div className="flex items-center gap-2">
                <span className="w-20 font-display text-lg font-bold uppercase">{DIAS_SEMANA_ROTULOS[idx]}</span>
                <select aria-label={`Tipo ${DIAS_SEMANA_ROTULOS[idx]}`} className="campo h-9" value={dia.tipo} onChange={(e) => atualizar(dia, { tipo: e.target.value as DiaCiclo["tipo"] })}>
                  <option value="treino">Treino</option>
                  <option value="descanso">Descanso</option>
                </select>
              </div>
              {treino && (
                <div className="grid grid-cols-3 gap-2">
                  <select className="campo h-9 px-2 text-xs" value={principal} onChange={(e) => {
                    const g = e.target.value as GrupoMuscular;
                    const c = obterCombinacoesValidas(g).includes(comb) ? comb : SOZINHO;
                    atualizar(dia, { grupos_musculares: gruposDaCombinacao(g, c) });
                  }}>
                    {GRUPOS_MUSCULARES.map((g) => <option key={g}>{g}</option>)}
                  </select>
                  <select className="campo h-9 px-2 text-xs" value={comb} onChange={(e) => atualizar(dia, { grupos_musculares: gruposDaCombinacao(principal, e.target.value) })}>
                    {obterCombinacoesValidas(principal).map((c) => <option key={c} value={c}>{c === SOZINHO ? "Sozinho" : `+ ${c}`}</option>)}
                  </select>
                  <select className="campo h-9 px-2 text-xs" value={dia.foco} onChange={(e) => atualizar(dia, { foco: e.target.value as FocoTreino })}>
                    {FOCOS.map((f) => <option key={f} value={f}>{ROTULOS_FOCO[f]}</option>)}
                  </select>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="cartao space-y-3">
        <h3 className="text-lg font-bold">Gerar treinos do padrão semanal</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="rotulo" htmlFor="inicio">Início</label>
            <input id="inicio" type="date" className="campo font-mono" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div>
            <label className="rotulo" htmlFor="semanas">Semanas (1–26)</label>
            <input id="semanas" type="number" min={1} max={26} className="campo font-mono" value={semanas}
              onChange={(e) => setSemanas(Math.min(26, Math.max(1, parseInt(e.target.value, 10) || 1)))} />
          </div>
        </div>
        <button className="btn btn-primario w-full" disabled={isPending}
          onClick={() => startTransition(async () => setRes(await aplicarCiclo(inicio, semanas)))}>
          {isPending && <Loader2 className="size-4 animate-spin" />} Gerar treinos
        </button>
        {res && (res.ok ? (
          <p className="mensagem-ok">
            {res.criados} treinos criados · {res.jaExistentes} ignorados (já tinham treino) · {res.semModelo} sem modelo/sugestão
          </p>
        ) : <p className="mensagem-erro">{res.erro}</p>)}
      </div>
    </div>
  );
}
