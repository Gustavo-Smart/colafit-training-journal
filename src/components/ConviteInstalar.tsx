import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  conviteDispensado,
  dispensarConvite,
  ehIos,
  ehSafariIos,
  estaInstalado,
  type EventoInstalacao,
} from "@/pwa/instalacao";

type Modo = "oculto" | "nativo" | "ios" | "ios-outro-navegador";

/** Cartão discreto que convida a instalar o app (Android/Chrome: botão; iOS: instruções). */
export function ConviteInstalar() {
  const [modo, setModo] = useState<Modo>("oculto");
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);

  useEffect(() => {
    if (estaInstalado() || conviteDispensado(Date.now(), window.localStorage)) return;

    const ua = window.navigator.userAgent;
    if (ehIos(ua, window.navigator.maxTouchPoints)) {
      setModo(ehSafariIos(ua) ? "ios" : "ios-outro-navegador");
      return;
    }

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacao);
      setModo("nativo");
    };
    const aoInstalar = () => setModo("oculto");
    window.addEventListener("beforeinstallprompt", aoPoderInstalar);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPoderInstalar);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  if (modo === "oculto") return null;

  const dispensar = () => {
    dispensarConvite(Date.now(), window.localStorage);
    setModo("oculto");
  };

  const instalar = async () => {
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    if (outcome === "dismissed") dispensarConvite(Date.now(), window.localStorage);
    setEvento(null);
    setModo("oculto");
  };

  return (
    <section
      aria-label="Instalar o aplicativo"
      className="cartao mx-5 mb-4 flex items-start gap-3 !p-4 sm:mx-6"
    >
      <img src="/icons/icon-192.png" alt="" width={44} height={44} className="rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Instale o ColaFit no celular</p>
        {modo === "nativo" && (
          <>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Abre em tela cheia, direto da tela inicial, e funciona sem internet.
            </p>
            <button type="button" onClick={instalar} className="btn btn-sm btn-primario mt-3">
              <Download aria-hidden className="size-4" /> Instalar app
            </button>
          </>
        )}
        {modo === "ios" && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Toque em{" "}
            <Share aria-label="Compartilhar" className="inline size-3.5 align-text-bottom" /> e
            depois em <strong>Adicionar à Tela de Início</strong>.
          </p>
        )}
        {modo === "ios-outro-navegador" && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Para instalar no iPhone, abra este endereço no <strong>Safari</strong> e use
            Compartilhar → Adicionar à Tela de Início.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dispensar}
        aria-label="Dispensar convite"
        className="btn btn-sm btn-fantasma -mr-2 -mt-2"
      >
        <X aria-hidden className="size-4" />
      </button>
    </section>
  );
}
