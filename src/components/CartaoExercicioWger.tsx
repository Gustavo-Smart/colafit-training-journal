import { Check, ChevronDown, Dumbbell, Plus } from "lucide-react";
import { useState } from "react";
import { CORES_GRUPOS } from "@/lib/dominio/constantes";
import { normalizarNome } from "@/lib/motions/resolver";
import type { ExercicioWger } from "@/lib/wger/catalogo";
import { BadgeGrupo } from "./ui-colafit";

interface Props {
  exercicio: ExercicioWger;
  /** O nome já está no treino em edição. */
  noTreino: boolean;
  aberto: boolean;
  onAlternar: () => void;
  onAdicionar: () => void;
}

/**
 * Um resultado da busca no catálogo wger: foto (quando existe), grupo, músculos e equipamento
 * na linha; "como fazer" e músculos secundários no detalhe. O botão de adicionar e o de detalhes
 * são separados para que tocar no detalhe nunca altere o treino por engano.
 */
export function CartaoExercicioWger({
  exercicio: e,
  noTreino,
  aberto,
  onAlternar,
  onAdicionar,
}: Props) {
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const idDetalhe = `wger-detalhe-${e.id}`;
  // O grupo já aparece no selo; não repete o mesmo nome como músculo (ex.: "Bíceps  Bíceps").
  const musculos = (e.musculos ?? [])
    .filter((m) => normalizarNome(m) !== normalizarNome(e.grupo))
    .join(" · ");
  const equipamentos = (e.equipamentos ?? []).join(" · ");
  const secundarios = (e.secundarios ?? []).join(" · ");
  const passos = e.passos ?? [];
  const temDetalhe = Boolean(secundarios) || passos.length > 0;

  return (
    <li>
      <div className="flex items-center gap-2 py-1.5">
        {e.miniatura && !fotoFalhou ? (
          <img
            src={e.miniatura}
            alt=""
            width={48}
            height={48}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-12 shrink-0 rounded-md bg-muted object-cover"
            onError={() => setFotoFalhou(true)}
          />
        ) : (
          // sem foto: mesmo tamanho, para a lista não "dançar" entre linhas com e sem imagem
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-md"
            style={{
              background: `color-mix(in srgb, ${CORES_GRUPOS[e.grupo]} 18%, transparent)`,
              color: CORES_GRUPOS[e.grupo],
            }}
          >
            <Dumbbell className="size-5" />
          </span>
        )}

        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-medium">{e.nome}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            <BadgeGrupo grupo={e.grupo} />
            {musculos && <span>{musculos}</span>}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            {equipamentos && <span>{equipamentos}</span>}
            <span>por {e.autor}</span>
            {noTreino && (
              <span className="inline-flex items-center gap-0.5 text-primary">
                <Check className="size-3" aria-hidden /> no treino
              </span>
            )}
          </span>
        </span>

        {temDetalhe && (
          <button
            type="button"
            className="btn btn-fantasma size-11 shrink-0 p-0"
            aria-label={`Detalhes de ${e.nome}`}
            aria-expanded={aberto}
            aria-controls={idDetalhe}
            onClick={onAlternar}
          >
            <ChevronDown
              className={`size-4 transition-transform ${aberto ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
        )}
        <button
          type="button"
          className="btn btn-fantasma size-11 shrink-0 p-0"
          aria-label={`Adicionar ${e.nome}`}
          onClick={onAdicionar}
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>

      {aberto && temDetalhe && (
        <div id={idDetalhe} className="mb-2 space-y-2 rounded-md bg-muted/40 p-2.5 text-xs">
          {secundarios && (
            <p>
              <span className="font-medium">Também trabalha:</span> {secundarios}
            </p>
          )}
          {passos.length > 0 && (
            <div>
              <p className="mb-1 font-medium">Como fazer</p>
              <ul className="space-y-1 text-muted-foreground">
                {passos.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
