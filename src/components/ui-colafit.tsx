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
            className="relative flex h-[var(--altura-nav)] flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground transition before:absolute before:inset-x-8 before:top-0 before:h-0.5 before:rounded-full before:bg-primary before:opacity-0 before:transition active:bg-secondary/60 data-[status=active]:font-semibold data-[status=active]:text-primary data-[status=active]:before:opacity-100"
          >
            <Icone className="size-5" />
            {rotulo}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Cabeçalho enxuto: título e marca na mesma linha para sobrar tela ao conteúdo. */
export function Cabecalho({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <header className="topo-gradiente px-4 pb-3 pt-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))]">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-3xl font-extrabold leading-none">{titulo}</h1>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">ColaFit</p>
      </div>
      {subtitulo && <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>}
    </header>
  );
}
