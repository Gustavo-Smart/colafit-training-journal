import { Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  CORES_GRUPOS,
  GRUPOS_MUSCULARES,
  criarLinhaVazia,
  type GrupoMuscular,
  type ItemExercicio,
} from "@/lib/dominio/constantes";
import { buscarNoCatalogo, type ExercicioWger } from "@/lib/wger/catalogo";
import {
  carregarCatalogoWger,
  type OrigemCatalogo,
  type ResultadoCatalogo,
} from "@/lib/wger/cliente";
import { configWger, type ConfigWger } from "@/lib/wger/config";
import { BadgeGrupo } from "./ui-colafit";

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

/**
 * Busca de exercícios no catálogo aberto do wger (wger.de, em português). Escolher um resultado
 * preenche a próxima linha do treino com o nome; séries e repetições continuam por conta do
 * usuário (ou dos padrões 3 × 10 ao salvar). A atribuição CC-BY-SA aparece em cada resultado.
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

  const resultados = useMemo(
    () =>
      estado.fase === "pronto"
        ? buscarNoCatalogo(estado.catalogo, termo, { grupo: grupo || null, limite: 15 })
        : [],
    [estado, termo, grupo],
  );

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

  if (!aberto) {
    return (
      <button
        type="button"
        className="btn btn-sm btn-tracejado w-full"
        onClick={() => setAberto(true)}
      >
        <Search className="size-4" /> Buscar no catálogo wger
      </button>
    );
  }

  return (
    <section
      aria-label="Catálogo de exercícios wger"
      className="space-y-2 rounded-lg border border-dashed p-3"
    >
      <div className="flex gap-2">
        <input
          className="campo min-w-0 flex-1"
          type="search"
          placeholder="Ex: rosca martelo"
          aria-label="Buscar exercício no wger"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          autoFocus
        />
        <select
          className="campo w-32 shrink-0"
          aria-label="Filtrar por grupo muscular"
          value={grupo}
          onChange={(e) => setGrupo(e.target.value as GrupoMuscular | "")}
        >
          <option value="">Todos</option>
          {GRUPOS_DO_WGER.map((g) => (
            <option key={g} value={g}>
              {g}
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
            <ul className="max-h-64 divide-y overflow-y-auto">
              {resultados.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left"
                    aria-label={`Adicionar ${e.nome}`}
                    onClick={() => adicionar(e)}
                  >
                    <span
                      aria-hidden
                      className="h-8 w-1 shrink-0 rounded-full"
                      style={{ background: CORES_GRUPOS[e.grupo] }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium">{e.nome}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                        <BadgeGrupo grupo={e.grupo} />
                        <span>por {e.autor}</span>
                      </span>
                    </span>
                    <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <p role="status" aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {adicionado ? `“${adicionado}” adicionado ao treino.` : ""}
      </p>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          Exercícios de{" "}
          <a className="underline" href={servidor.origin} target="_blank" rel="noreferrer noopener">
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
        <button type="button" className="underline" onClick={() => setAberto(false)}>
          Fechar
        </button>
      </div>
    </section>
  );
}
