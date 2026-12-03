import { toast } from "sonner";

/**
 * O service worker só roda no build de produção, fora de iframes e fora do
 * preview da Lovable (para o editor nunca servir uma versão antiga em cache).
 */
export function ambienteDeServiceWorker(): boolean {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  if (!import.meta.env.PROD) return false;
  if (window.self !== window.top) return false;
  const host = window.location.hostname;
  return !(host.endsWith("lovableproject.com") || host.startsWith("id-preview--"));
}

export function registrarServiceWorker(): void {
  if (!ambienteDeServiceWorker()) return;

  // Na primeira instalação não há controlador anterior; recarregar aí seria ruído.
  const haviaControlador = navigator.serviceWorker.controller !== null;
  let recarregando = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!haviaControlador || recarregando) return;
    recarregando = true;
    window.location.reload();
  });

  const avisarAtualizacao = (registro: ServiceWorkerRegistration) => {
    toast("Nova versão disponível", {
      id: "pwa-atualizacao",
      duration: Infinity,
      action: {
        label: "Atualizar",
        onClick: () => registro.waiting?.postMessage({ type: "SKIP_WAITING" }),
      },
    });
  };

  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .then((registro) => {
      if (registro.waiting && navigator.serviceWorker.controller) avisarAtualizacao(registro);

      registro.addEventListener("updatefound", () => {
        const novo = registro.installing;
        novo?.addEventListener("statechange", () => {
          if (novo.state === "installed" && navigator.serviceWorker.controller) {
            avisarAtualizacao(registro);
          }
        });
      });

      // App aberto por dias no celular: confere atualização ao voltar para o primeiro plano.
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) registro.update().catch(() => {});
      });
    })
    .catch((erro) => console.warn("Service worker não registrado:", erro));
}
