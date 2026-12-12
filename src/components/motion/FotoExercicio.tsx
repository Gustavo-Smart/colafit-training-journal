import { useEffect, useState } from "react";
import type { ExercicioWger } from "@/lib/wger/catalogo";
import { acharExercicioComFoto, catalogoCompartilhado } from "@/lib/wger/foto";

/** Exercício do catálogo wger com foto para este nome (null enquanto carrega ou se não houver). */
export function useFotoWger(nome: string, ativo = true): ExercicioWger | null {
  const [achado, setAchado] = useState<ExercicioWger | null>(null);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    void catalogoCompartilhado().then((c) => vivo && setAchado(acharExercicioComFoto(c, nome)));
    return () => {
      vivo = false;
    };
  }, [nome, ativo]);
  return ativo ? achado : null;
}

/** Foto do exercício (wger) usada quando não existe animação 3D. */
export function FotoExercicio({ exercicio: e }: { exercicio: ExercicioWger }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou || !e.miniatura) return null;
  return (
    <div className="space-y-4">
      <figure className="space-y-1">
        <img
          src={e.miniatura}
          alt={`Execução de ${e.nome}`}
          loading="lazy"
          onError={() => setFalhou(true)}
          className="mx-auto max-h-[46dvh] w-full rounded-xl bg-white object-contain"
        />
        <figcaption className="text-center text-xs text-muted-foreground">
          Foto: {e.autor} · wger (CC-BY-SA)
        </figcaption>
      </figure>
      {e.musculos.length > 0 && (
        <section>
          <h3 className="rotulo">Músculos trabalhados</h3>
          <div className="flex flex-wrap gap-1.5">
            {e.musculos.map((m) => (
              <span key={m} className="pilula border">{m}</span>
            ))}
            {e.secundarios.map((m) => (
              <span key={m} className="pilula text-muted-foreground">{m}</span>
            ))}
          </div>
        </section>
      )}
      {e.passos && e.passos.length > 0 && (
        <section>
          <h3 className="rotulo">Como fazer</h3>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            {e.passos.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
