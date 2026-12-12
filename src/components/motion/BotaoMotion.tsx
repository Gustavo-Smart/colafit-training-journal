import { Image as IconeFoto, Rotate3d } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { CORES_GRUPOS } from "@/lib/dominio/constantes";
import { normalizarNome, resolverMotion } from "@/lib/motions/resolver";
import { ROTULOS_ZONAS } from "@/lib/motions/tipos";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeGrupo, corGrupo } from "../ui-colafit";
import { FotoExercicio, useFotoWger } from "./FotoExercicio";

// O three.js só é baixado quando alguém abre um motion.
const carregarVisualizador = () => import("./VisualizadorMotion");
const VisualizadorMotion = lazy(carregarVisualizador);

interface Props {
  nome: string;
  /** "resumo": ícone compacto das listas (some se não houver animação); "campo": ao lado do input. */
  variante: "resumo" | "campo";
  /** Texto de apoio, ex.: "4 × 10-12". */
  detalhe?: string;
  /** Na variante "resumo", mantém o espaço do ícone para alinhar linhas sem animação. */
  reservarEspaco?: boolean;
}

export function BotaoMotion({ nome, variante, detalhe, reservarEspaco }: Props) {
  const motion = resolverMotion(nome);
  const [aberto, setAberto] = useState(false);
  const foto = useFotoWger(nome, !motion && nome.trim().length > 0);

  if (!motion && foto) {
    const rotuloFoto = `Ver foto de ${nome.trim()}`;
    return (
      <>
        <button
          type="button"
          className={
            variante === "resumo"
              ? "btn btn-sm btn-fantasma size-10 p-0 text-primary"
              : "btn btn-fantasma size-11 shrink-0 p-0 text-primary"
          }
          aria-label={rotuloFoto}
          title={rotuloFoto}
          onClick={() => setAberto(true)}
        >
          <IconeFoto className="size-4" />
        </button>
        <Drawer open={aberto} onOpenChange={setAberto} shouldScaleBackground={false}>
          <DrawerContent className="mx-auto max-h-[92dvh] max-w-md rounded-t-xl">
            <DrawerHeader className="pb-2 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <BadgeGrupo grupo={foto.grupo} />
                {detalhe && (
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{detalhe}</span>
                )}
              </div>
              <DrawerTitle className="break-words font-display text-2xl font-bold uppercase leading-tight">
                {nome.trim()}
              </DrawerTitle>
              <DrawerDescription className="sr-only">Foto de execução</DrawerDescription>
            </DrawerHeader>
            <div className="space-y-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <FotoExercicio exercicio={foto} />
              <DrawerClose asChild>
                <button type="button" className="btn btn-secundario w-full">
                  Fechar
                </button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  if (!motion && variante === "resumo") {
    return reservarEspaco ? <span aria-hidden className="size-10 shrink-0" /> : null;
  }

  const classe =
    variante === "resumo"
      ? "btn btn-sm btn-fantasma size-10 p-0 text-primary"
      : "btn btn-fantasma size-11 shrink-0 p-0 text-primary";
  const rotulo = motion
    ? `Ver movimento de ${nome.trim()}`
    : "Digite um exercício da lista para ver o movimento";

  return (
    <>
      <button
        type="button"
        className={classe}
        aria-label={rotulo}
        title={rotulo}
        disabled={!motion}
        onPointerEnter={() => void carregarVisualizador()}
        onFocus={() => void carregarVisualizador()}
        onClick={() => setAberto(true)}
      >
        <Rotate3d className="size-4" />
      </button>
      {motion && (
        <Drawer open={aberto} onOpenChange={setAberto} shouldScaleBackground={false}>
          <DrawerContent className="mx-auto max-h-[92dvh] max-w-md rounded-t-xl">
            <DrawerHeader className="pb-2 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <BadgeGrupo grupo={motion.grupo} />
                {detalhe && (
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{detalhe}</span>
                )}
              </div>
              <DrawerTitle className="break-words font-display text-2xl font-bold uppercase leading-tight">
                {nome.trim()}
              </DrawerTitle>
              <DrawerDescription
                className={normalizarNome(motion.rotulo) === normalizarNome(nome) ? "sr-only" : ""}
              >
                Padrão de movimento: {motion.rotulo}
              </DrawerDescription>
            </DrawerHeader>

            <div className="space-y-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Suspense
                fallback={<Skeleton className="aspect-square max-h-[46dvh] w-full rounded-xl" />}
              >
                <VisualizadorMotion motion={motion} cor={CORES_GRUPOS[motion.grupo]} />
              </Suspense>

              <section>
                <h3 className="rotulo">Músculos trabalhados</h3>
                <div className="flex flex-wrap gap-1.5">
                  {motion.primarios.map((z) => (
                    <span
                      key={z}
                      className="pilula border"
                      style={{ borderColor: corGrupo(motion.grupo), color: corGrupo(motion.grupo) }}
                    >
                      {ROTULOS_ZONAS[z]}
                    </span>
                  ))}
                  {motion.secundarios.map((z) => (
                    <span key={z} className="pilula text-muted-foreground">
                      {ROTULOS_ZONAS[z]}
                    </span>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="rotulo">Dica de execução</h3>
                <p className="text-sm leading-relaxed">{motion.dica}</p>
              </section>

              <DrawerClose asChild>
                <button type="button" className="btn btn-secundario w-full">
                  Fechar
                </button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}
