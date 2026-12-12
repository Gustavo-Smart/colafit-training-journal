import { normalizarNome } from "@/lib/motions/resolver";
import type { ExercicioWger } from "./catalogo";
import { carregarCatalogoWger } from "./cliente";

/** Exercício do catálogo com foto cujo nome bate exatamente (sem acentos/maiúsculas). */
export function acharExercicioComFoto(
  catalogo: readonly ExercicioWger[],
  nome: string,
): ExercicioWger | null {
  const alvo = normalizarNome(nome);
  if (!alvo) return null;
  return catalogo.find((e) => e.miniatura && normalizarNome(e.nome) === alvo) ?? null;
}

let promessa: Promise<readonly ExercicioWger[]> | null = null;

/** Uma única carga do catálogo por sessão, compartilhada por todas as telas. */
export function catalogoCompartilhado(): Promise<readonly ExercicioWger[]> {
  promessa ??= carregarCatalogoWger()
    .then((r) => (r.ok ? r.catalogo : []))
    .catch(() => []);
  return promessa;
}
