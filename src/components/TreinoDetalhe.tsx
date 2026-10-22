import { Link } from "@tanstack/react-router";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { ROTULOS_FOCO, type RegistroTreino } from "@/lib/dominio/constantes";
import { estimarDuracaoMinutos, formatarDuracao } from "@/lib/dominio/duracao";
import { excluirRegistro } from "@/lib/acoes";
import { BadgeGrupo } from "./ui-colafit";

export function TabelaResumo({ registro }: { registro: RegistroTreino }) {
  return (
    <ul className="divide-y divide-border">
      {registro.exercicios.map((e, i) => (
        <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0 break-words">{e.nome}</span>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {e.series || "3"} × {e.repeticoes || "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AcoesTreino({ data }: { data: string }) {
  return (
    <div className="flex gap-2">
      <Link to="/planejar" search={{ data }} className="btn btn-sm btn-secundario">
        <Pencil className="size-3.5" /> Editar
      </Link>
      <Link to="/planejar" search={{ data, copiar: 1 }} className="btn btn-sm btn-secundario">
        <Copy className="size-3.5" /> Copiar
      </Link>
      <button
        type="button"
        className="btn btn-sm btn-fantasma ml-auto hover:text-destructive"
        aria-label="Excluir treino"
        onClick={() => {
          if (window.confirm("Excluir este treino? Esta ação não pode ser desfeita."))
            void excluirRegistro(data);
        }}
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
