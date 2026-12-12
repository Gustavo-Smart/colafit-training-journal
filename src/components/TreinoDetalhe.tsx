import { Link } from "@tanstack/react-router";
import { Copy, Dumbbell, Pencil, Trash2 } from "lucide-react";
import { resumoSeries } from "@/lib/dominio/cargas";
import { ROTULOS_FOCO, type RegistroTreino } from "@/lib/dominio/constantes";
import { toast } from "sonner";
import { formatarDataPtBr } from "@/lib/dominio/datas";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { excluirRegistro, restaurarRegistro } from "@/lib/acoes";
import { resolverMotion } from "@/lib/motions/resolver";
import { BotaoMotion } from "./motion/BotaoMotion";
import { BadgeGrupo } from "./ui-colafit";

export function TabelaResumo({ registro }: { registro: RegistroTreino }) {
  const algumaAnimacao = registro.exercicios.some((e) => resolverMotion(e.nome));
  return (
    <ul className="lista-exercicios divide-y divide-border">
      {registro.exercicios.map((e, i) => (
        <li
          key={i}
          className={`flex items-center gap-2 text-sm ${algumaAnimacao ? "py-1" : "py-2"}`}
        >
          <span className="w-4 shrink-0 font-mono text-[10px] text-muted-foreground" aria-hidden>
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className="min-w-0 flex-1 break-words text-[13px] leading-relaxed">
            {e.nome}
            {resumoSeries(e.series_feitas) && (
              <span className="block font-mono text-[11px] text-muted-foreground">
                {resumoSeries(e.series_feitas)}
              </span>
            )}
          </span>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {e.series || "3"} × {e.repeticoes || "—"}
          </span>
          <BotaoMotion
            nome={e.nome}
            variante="resumo"
            reservarEspaco={algumaAnimacao}
            detalhe={`${e.series || "3"} × ${e.repeticoes || "—"}`}
          />
        </li>
      ))}
    </ul>
  );
}

/** Exclui sem diálogo bloqueante: o toast oferece "Desfazer" por alguns segundos. */
async function excluirComDesfazer(registro: RegistroTreino) {
  const r = await excluirRegistro(registro.data);
  if (!r.ok) {
    toast.error(r.erro ?? "Não foi possível excluir o treino.");
    return;
  }
  toast(`Treino de ${formatarDataPtBr(registro.data)} excluído`, {
    duration: 6000,
    action: {
      label: "Desfazer",
      onClick: () => {
        void restaurarRegistro(registro).then((res) => {
          if (!res.ok) toast.error(res.erro ?? "Não foi possível desfazer.");
        });
      },
    },
  });
}

export function AcoesTreino({ registro }: { registro: RegistroTreino }) {
  const data = registro.data;
  return (
    <div className="flex gap-2 border-t pt-4">
      <Link to="/planejar" search={{ data }} className="btn btn-sm btn-secundario">
        <Pencil className="size-3.5" /> Editar
      </Link>
      <Link to="/planejar" search={{ data, copiar: 1 }} className="btn btn-sm btn-secundario">
        <Copy className="size-3.5" /> Copiar
      </Link>
      <Link to="/treino" search={{ data }} className="btn btn-sm btn-secundario">
        <Dumbbell className="size-3.5" /> Cargas
      </Link>
      <button
        type="button"
        className="btn btn-sm btn-fantasma ml-auto hover:text-destructive"
        aria-label="Excluir treino"
        onClick={() => void excluirComDesfazer(registro)}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function CabecalhoTreino({ registro }: { registro: RegistroTreino }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {registro.grupos_musculares.map((g) => (
        <BadgeGrupo key={g} grupo={g} />
      ))}
      <span className="pilula">{ROTULOS_FOCO[registro.foco]}</span>
      <span className="ml-auto font-mono text-sm text-primary">
        {formatarDuracao(estimarDuracaoMinutos(registro.exercicios, registro.foco))}
      </span>
    </div>
  );
}
