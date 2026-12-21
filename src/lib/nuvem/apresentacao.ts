/** Textos e filtros do registro de alterações e do status da nuvem (puro). */
import type { StatusNuvem } from "./sincronizacao";
import type { AlteracaoRegistrada } from "./repositorio";

export type FiltroRegistro = "todas" | "alteracoes" | "exclusoes";

export function formatarMomento(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

export function filtrarAlteracoes(lista: AlteracaoRegistrada[], filtro: FiltroRegistro) {
  if (filtro === "exclusoes") return lista.filter((a) => a.operacao === "DELETE");
  if (filtro === "alteracoes") return lista.filter((a) => a.operacao !== "DELETE");
  return lista;
}

const plural = (n: number) => `${n} ${n === 1 ? "alteração" : "alterações"}`;

/** O mesmo critério usado pela Conta para afirmar que não há nada fora da nuvem. */
export function estaTudoNaNuvem(s: StatusNuvem): boolean {
  return (
    s.fase !== "sincronizando" &&
    s.fase !== "offline" &&
    s.fase !== "erro" &&
    s.pendentes === 0 &&
    s.ultima !== null
  );
}

/** Frase curta sobre o estado da sincronização, para a tela Minha conta. */
export function descreverStatus(s: StatusNuvem): string {
  if (s.fase === "sincronizando") return "Sincronizando…";
  if (s.fase === "offline") {
    return s.pendentes
      ? `Sem internet. ${plural(s.pendentes)} aguardando para subir.`
      : "Sem internet. Seus treinos continuam salvos no aparelho.";
  }
  if (s.fase === "erro") {
    return s.pendentes
      ? `Não foi possível sincronizar. ${plural(s.pendentes)} aguardando; tentamos de novo em seguida.`
      : "Não foi possível sincronizar agora.";
  }
  if (s.pendentes) return `${plural(s.pendentes)} aguardando para subir.`;
  if (s.ultima && estaTudoNaNuvem(s)) {
    const quando = formatarMomento(s.ultima);
    return quando ? `Tudo na nuvem. Última sincronização: ${quando}.` : "Tudo na nuvem.";
  }
  return "Ainda não sincronizado.";
}
