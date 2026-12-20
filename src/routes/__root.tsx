import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import fonteDisplay from "../assets/fonts/big-shoulders-display-latin-wght-normal.woff2?url";
import fonteTexto from "../assets/fonts/dm-sans-latin-wght-normal.woff2?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { NavegacaoInferior } from "../components/ui-colafit";
import { Toaster } from "../components/ui/sonner";
import { AvisoOffline } from "../components/AvisoOffline";
import { GuardaAutenticacao } from "../components/auth/GuardaAutenticacao";
import { SincronizadorNuvem } from "../components/auth/SincronizadorNuvem";
import { ehRotaDeAutenticacao } from "../lib/auth/caminho";
import { pedirArmazenamentoPersistente } from "../pwa/armazenamento";
import { registrarServiceWorker } from "../pwa/registrar-sw";

/** Fontes do primeiro paint: pré-carregadas para evitar troca visível de fonte. */
const FONTES_CRITICAS = [fonteDisplay, fonteTexto];

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo deu errado por aqui. Tente recarregar ou volte ao início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Diário de Treino — ColaFit" },
      {
        name: "description",
        content:
          "Registre, planeje e acompanhe seus treinos de musculação em um diário mobile-first.",
      },
      { name: "theme-color", content: "#151715", media: "(prefers-color-scheme: dark)" },
      { name: "theme-color", content: "#f5f3ee", media: "(prefers-color-scheme: light)" },
      // iOS: abre em tela cheia quando adicionado à Tela de Início.
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "ColaFit" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "application-name", content: "ColaFit" },
      { name: "format-detection", content: "telephone=no" },
      { property: "og:title", content: "Diário de Treino — ColaFit" },
      {
        property: "og:description",
        content:
          "Registre, planeje e acompanhe seus treinos de musculação em um diário mobile-first.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "pt_BR" },
    ],
    links: [
      ...FONTES_CRITICAS.map((href) => ({
        rel: "preload",
        href,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      })),
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", href: "/icons/icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Coluna do app com a navegação inferior; as telas de login ficam sem navegação. */
function ShellDoApp() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const telaDeAutenticacao = ehRotaDeAutenticacao(pathname);
  return (
    <>
      {/* Shell mobile-first: coluna centralizada com folga para a navegação inferior fixa. */}
      <div
        className={`mx-auto min-h-dvh max-w-md sm:border-x ${telaDeAutenticacao ? "" : "pb-[calc(var(--altura-nav)+1rem+env(safe-area-inset-bottom))]"}`}
      >
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </div>
      {!telaDeAutenticacao && <NavegacaoInferior />}
    </>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    registrarServiceWorker();
    void pedirArmazenamentoPersistente();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <GuardaAutenticacao>
        <ShellDoApp />
      </GuardaAutenticacao>
      <SincronizadorNuvem />
      <AvisoOffline />
      <Toaster
        theme="system"
        position="top-center"
        offset="max(0.75rem, env(safe-area-inset-top))"
      />
    </QueryClientProvider>
  );
}
