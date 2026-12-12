import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  GRUPOS_MUSCULARES,
  criarLinhaVazia,
  type GrupoMuscular,
  type ItemExercicio,
} from "@/lib/dominio/constantes";
import { normalizarNome } from "@/lib/motions/resolver";
import { NOMES_EQUIPAMENTO, buscarNoCatalogo, type ExercicioWger } from "@/lib/wger/catalogo";
import {
  carregarCatalogoWger,
  type OrigemCatalogo,
  type ResultadoCatalogo,
} from "@/lib/wger/cliente";
import { configWger, type ConfigWger } from "@/lib/wger/config";
import { CartaoExercicioWger } from "./CartaoExercicioWger";

interface Props {
  linhas: ItemExercicio[];
  onChange: (linhas: ItemExercicio[]) => void;
  /** Injetável para teste; por padrão busca no wger (com cache, ver `lib/wger/config.ts`). */
  carregar?: () => Promise<ResultadoCatalogo>;
  /** Por padrão, a configuração do build (variáveis VITE_WGER_*). */
  config?: ConfigWger;
}

type Estado =
  | { fase: "fechado" }
  | { fase: "carregando" }
  | { fase: "erro"; erro: string }
  | { fase: "pronto"; catalogo: ExercicioWger[]; origem: OrigemCatalogo };

const GRUPOS_DO_WGER = GRUPOS_MUSCULARES.filter((g) => g !== "Corpo inteiro");
const PAGINA = 15;

/**
 * Busca de exercícios no catálogo aberto do wger (wger.de, em português), numa folha que ocupa a
 * tela (no celular a lista não disputa espaço com a barra fixa de salvar). Cada resultado mostra
 * foto, músculos e equipamento; escolher um preenche a próxima linha do treino com o nome (séries
 * e repetições continuam por conta do usuário, ou dos padrões 3 × 10 ao salvar). A folha fica
 * aberta para adicionar vários exercícios em sequência. A atribuição CC-BY-SA aparece em cada
 * resultado e no rodapé.
 */
export function BuscaExercicioWger({
  linhas,
  onChange,
  carregar = carregarCatalogoWger,
  config = configWger(),
}: Props) {
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<Estado>({ fase: "fechado" });
  const [termo, setTermo] = useState("");
  const [grupo, setGrupo] = useState<GrupoMuscular | "">("");
  const [equipamento, setEquipamento] = useState("");
  const [limite, setLimite] = useState(PAGINA);
  const [detalhe, setDetalhe] = useState<number | null>(null);
  const [adicionado, setAdicionado] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    setEstado({ fase: "carregando" });
    carregar().then((r) => {
      if (!ativo) return;
      setEstado(
        r.ok
          ? { fase: "pronto", catalogo: r.catalogo, origem: r.origem }
          : { fase: "erro", erro: r.erro },
      );
    });
    return () => {
      ativo = false;
    };
    // `carregar` é estável na prática (padrão do módulo); só recarrega ao abrir/tentar de novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, tentativa]);

  const todos = useMemo(
    () =>
      estado.fase === "pronto"
        ? buscarNoCatalogo(estado.catalogo, termo, {
            grupo: grupo || null,
            equipamento: equipamento || null,
            limite: Number.POSITIVE_INFINITY,
          })
        : [],
    [estado, termo, grupo, equipamento],
  );
  const resultados = todos.slice(0, limite);

  const nomesNoTreino = useMemo(
    () => new Set(linhas.map((l) => normalizarNome(l.nome)).filter(Boolean)),
    [linhas],
  );
  const totalNoTreino = linhas.filter((l) => l.nome.trim()).length;

  const adicionar = (e: ExercicioWger) => {
    const ultima = linhas[linhas.length - 1];
    const vaga = ultima && !ultima.nome.trim();
    onChange(
      vaga
        ? linhas.map((l, i) => (i === linhas.length - 1 ? { ...l, nome: e.nome } : l))
        : [...linhas, { ...criarLinhaVazia(), nome: e.nome }],
    );
    setAdicionado(e.nome);
  };

  if (!config.ativo) return null;

  // Crédito aponta para o servidor configurado; a licença CC-BY-SA só é afirmada para o wger.de.
  const servidor = new URL(config.urlBase);
  const ehWgerOficial = servidor.hostname === "wger.de";

  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-tracejado w-full"
        onClick={() => setAberto(true)}
      >
        <Search className="size-4" /> Buscar no catálogo wger
      </button>

      <Drawer open={aberto} onOpenChange={setAberto} shouldScaleBackground={false}>
        <DrawerContent className="mx-auto h-[92dvh] max-w-md rounded-t-xl">
          <DrawerHeader className="pb-2 text-left">
            <DrawerTitle className="font-display text-2xl font-bold uppercase leading-tight">
              Catálogo de exercícios
            </DrawerTitle>
            <DrawerDescription>
              {totalNoTreino === 0
                ? "Toque em + para montar o treino."
                : `${totalNoTreino} no treino. Toque em + para adicionar mais.`}
            </DrawerDescription>
          </DrawerHeader>

          <section
            aria-label="Catálogo de exercícios wger"
            className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <input
              className="campo w-full"
              type="search"
              placeholder="Ex: rosca martelo"
              aria-label="Buscar exercício no wger"
              value={termo}
              onChange={(e) => {
                setTermo(e.target.value);
                setLimite(PAGINA);
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                className="campo min-w-0"
                aria-label="Filtrar por grupo muscular"
                value={grupo}
                onChange={(e) => {
                  setGrupo(e.target.value as GrupoMuscular | "");
                  setLimite(PAGINA);
                }}
              >
                <option value="">Grupo</option>
                {GRUPOS_DO_WGER.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                className="campo min-w-0"
                aria-label="Filtrar por equipamento"
                value={equipamento}
                onChange={(e) => {
                  setEquipamento(e.target.value);
                  setLimite(PAGINA);
                }}
              >
                <option value="">Equipamento</option>
                {NOMES_EQUIPAMENTO.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            {estado.fase === "carregando" && (
              <p role="status" className="text-xs text-muted-foreground">
                Carregando catálogo…
              </p>
            )}

            {estado.fase === "erro" && (
              <div role="alert" className="space-y-2 text-xs">
                <p className="text-destructive">{estado.erro}</p>
                <button
                  type="button"
                  className="btn btn-sm btn-secundario"
                  onClick={() => setTentativa((n) => n + 1)}
                >
                  Tentar de novo
                </button>
              </div>
            )}

            {estado.fase === "pronto" && (
              <>
                {estado.origem === "cache-vencido" && (
                  <p role="status" className="text-xs text-muted-foreground">
                    Sem conexão: mostrando o catálogo salvo neste aparelho.
                  </p>
                )}
                {resultados.length === 0 ? (
                  <p role="status" className="text-xs text-muted-foreground">
                    Nenhum exercício encontrado.
                  </p>
                ) : (
                  <ul className="min-h-0 flex-1 divide-y overflow-y-auto" data-vaul-no-drag>
                    {resultados.map((e) => (
                      <CartaoExercicioWger
                        key={e.id}
                        exercicio={e}
                        noTreino={nomesNoTreino.has(normalizarNome(e.nome))}
                        aberto={detalhe === e.id}
                        onAlternar={() => setDetalhe((atual) => (atual === e.id ? null : e.id))}
                        onAdicionar={() => adicionar(e)}
                      />
                    ))}
                    {todos.length > resultados.length && (
                      <li className="py-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-fantasma w-full"
                          onClick={() => setLimite((n) => n + PAGINA)}
                        >
                          Mostrar mais ({todos.length - resultados.length})
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </>
            )}

            <p
              role="status"
              aria-live="polite"
              className="min-h-4 truncate text-xs text-muted-foreground"
            >
              {adicionado ? `“${adicionado}” adicionado ao treino.` : ""}
            </p>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>
                Exercícios e fotos de{" "}
                <a
                  className="underline"
                  href={servidor.origin}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {servidor.hostname}
                </a>
                {ehWgerOficial && (
                  <>
                    {" "}
                    ·{" "}
                    <a
                      className="underline"
                      href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br"
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      CC-BY-SA
                    </a>
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primario w-full"
              onClick={() => setAberto(false)}
            >
              Concluir
            </button>
          </section>
        </DrawerContent>
      </Drawer>
    </>
  );
}
