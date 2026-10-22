import { Link } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, History } from "lucide-react";
import { CORES_GRUPOS, type GrupoMuscular } from "@/lib/dominio/constantes";

const VARS: Record<GrupoMuscular, string> = {
  Peito: "--grupo-peito",
  Costas: "--grupo-costas",
  Pernas: "--grupo-pernas",
  Ombros: "--grupo-ombros",
  Bíceps: "--grupo-biceps",
  Tríceps: "--grupo-triceps",
  Abdômen: "--grupo-abdomen",
  Cardio: "--grupo-cardio",
  "Corpo inteiro": "--grupo-corpo-inteiro",
};

export const corGrupo = (g: GrupoMuscular) => `var(${VARS[g]}, ${CORES_GRUPOS[g]})`;

export function BadgeGrupo({ grupo }: { grupo: GrupoMuscular }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{ borderColor: corGrupo(grupo), color: corGrupo(grupo) }}
    >
      <span className="size-1.5 rounded-full" style={{ background: corGrupo(grupo) }} />
      {grupo}
    </span>
  );
}

const ITENS = [
  { to: "/", rotulo: "Início", Icone: CalendarDays },
  { to: "/planejar", rotulo: "Planejar", Icone: ClipboardList },
  { to: "/historico", rotulo: "Histórico", Icone: History },
] as const;

export function NavegacaoInferior() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:border-x"
    >
      <div className="grid grid-cols-3">
        {ITENS.map(({ to, rotulo, Icone }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: true, includeSearch: false }}
            className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground transition data-[status=active]:font-semibold data-[status=active]:text-primary"
          >
            <Icone className="size-5" />
            {rotulo}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Cabecalho({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <header className="topo-gradiente px-4 pb-4 pt-[max(2rem,calc(env(safe-area-inset-top)+0.75rem))]">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">ColaFit</p>
      <h1 className="text-4xl font-extrabold leading-none">{titulo}</h1>
      {subtitulo && <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>}
    </header>
  );
}
