import { useEffect, useRef } from "react";

export type Msg = { tipo: "ok" | "erro"; texto: string } | null;

const TEMPO_PADRAO_MS = 5000;

/**
 * Feedback inline acessível: erros usam role="alert" e ficam até serem corrigidos;
 * confirmações usam role="status" e somem sozinhas (comportamento do rascunho HTML).
 */
export function Mensagem({ msg, onFechar }: { msg: Msg; onFechar?: () => void }) {
  // Ref evita reiniciar o temporizador a cada render do pai (callbacks inline mudam de identidade).
  const fechar = useRef(onFechar);
  fechar.current = onFechar;

  useEffect(() => {
    if (!msg || msg.tipo !== "ok") return;
    const t = window.setTimeout(() => fechar.current?.(), TEMPO_PADRAO_MS);
    return () => window.clearTimeout(t);
  }, [msg]);

  if (!msg) return null;
  return (
    <p
      role={msg.tipo === "erro" ? "alert" : "status"}
      aria-live={msg.tipo === "erro" ? "assertive" : "polite"}
      className={msg.tipo === "ok" ? "mensagem-ok" : "mensagem-erro"}
    >
      {msg.texto}
    </p>
  );
}
