import { useEffect } from "react";

import { useSessao } from "@/lib/auth/sessao";
import { iniciarNuvem, sincronizarAgora } from "@/lib/nuvem/sincronizacao";

/** Liga a sincronização com a nuvem quando há uma conta logada. Não desenha nada. */
export function SincronizadorNuvem() {
  const { status } = useSessao();
  useEffect(() => {
    if (status !== "autenticado") return;
    iniciarNuvem();
    void sincronizarAgora(true);
  }, [status]);
  return null;
}
