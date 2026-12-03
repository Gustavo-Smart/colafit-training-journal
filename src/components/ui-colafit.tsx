import { Link } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, History } from "lucide-react";
import { CORES_GRUPOS, type GrupoMuscular } from "@/lib/dominio/constantes";
import { MenuNovoTreino } from "./MenuNovoTreino";
import { LinkConta } from "./auth/LinkConta";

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
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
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
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t bg-card/95 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:border-x"
    >
      <div className="grid h-[var(--altura-nav)] grid-cols-3 items-center gap-1">
        {ITENS.map(({ to, rotulo, Icone }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: true, includeSearch: false }}
            className="flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-[0.85rem] text-[11px] text-muted-foreground transition hover:bg-secondary/60 data-[status=active]:bg-primary/10 data-[status=active]:font-semibold data-[status=active]:text-primary"
          >
            <Icone className="size-[18px]" strokeWidth={1.7} aria-hidden />
            {rotulo}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Cabecalho({
  titulo,
  subtitulo,
  contexto,
  data,
}: {
  titulo: string;
  subtitulo?: string;
  contexto?: string;
  data?: string | undefined;
}) {
  return (
    <header className="px-5 pb-6 pt-[max(1.75rem,calc(env(safe-area-inset-top)+1rem))] sm:px-6">
      <div className="mb-7 flex items-center justify-between gap-4">
        <Link to="/" aria-label="ColaFit — Início" className="w-fit">
          <span className="block font-display text-[2rem] font-extrabold leading-none tracking-[-0.04em]">
            colafit<span className="text-primary">.</span>
          </span>
          <span className="mt-2 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
            Seu diário de treino
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LinkConta />
          <MenuNovoTreino data={data} />
        </div>
      </div>
      {contexto && <p className="sobretitulo mb-2">{contexto}</p>}
      <h1 className="titulo-pagina">{titulo}</h1>
      {subtitulo && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitulo}</p>
      )}
    </header>
  );
}
