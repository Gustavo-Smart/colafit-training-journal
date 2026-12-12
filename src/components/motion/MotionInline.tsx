import { lazy, Suspense } from "react";
import { CORES_GRUPOS } from "@/lib/dominio/constantes";
import { normalizarNome, resolverMotion } from "@/lib/motions/resolver";
import { ROTULOS_ZONAS } from "@/lib/motions/tipos";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeGrupo, corGrupo } from "../ui-colafit";
import { FotoExercicio, useFotoWger } from "./FotoExercicio";

// O three.js só é baixado quando a página precisa exibir um motion.
const VisualizadorMotion = lazy(() => import("./VisualizadorMotion"));

/** O mesmo conteúdo do drawer de `BotaoMotion`, mas embutido na página (treino ao vivo). */
export function MotionInline({ nome, detalhe }: { nome: string; detalhe?: string }) {
  const motion = resolverMotion(nome);
  const foto = useFotoWger(nome, !motion);

  if (!motion) {
    if (foto) return <FotoExercicio exercicio={foto} />;
    return (
      <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
        Este exercício ainda não tem animação 3D.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <BadgeGrupo grupo={motion.grupo} />
        {normalizarNome(motion.rotulo) !== normalizarNome(nome) && (
          <span className="text-xs text-muted-foreground">Padrão: {motion.rotulo}</span>
        )}
        {detalhe && (
          <span className="ml-auto font-mono text-xs text-muted-foreground">{detalhe}</span>
        )}
      </div>

      <Suspense fallback={<Skeleton className="aspect-square max-h-[46dvh] w-full rounded-xl" />}>
        <VisualizadorMotion key={motion.id} motion={motion} cor={CORES_GRUPOS[motion.grupo]} />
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
    </div>
  );
}
