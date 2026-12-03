// Lógica pura (sem React) do convite para instalar o app. Fica separada para ser testável.

export const CHAVE_CONVITE = "colafit:convite-instalar";
/** Depois de dispensado, o convite só volta passado este prazo. */
export const DIAS_SEM_CONVITE = 14;

/** O evento `beforeinstallprompt` ainda não está nos tipos do DOM. */
export interface EventoInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** iPhone/iPad (inclui iPadOS 13+, que se apresenta como "Macintosh" com toque). */
export function ehIos(userAgent: string, pontosDeToque: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && pontosDeToque > 1;
}

/** No iOS só o Safari instala PWA; navegadores de terceiros (Chrome, Firefox, Edge) não. */
export function ehSafariIos(userAgent: string): boolean {
  return !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(userAgent);
}

export function estaInstalado(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneIos = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia("(display-mode: standalone)").matches || standaloneIos === true;
}

export function conviteDispensado(agora: number, armazenamento: Pick<Storage, "getItem">): boolean {
  try {
    const bruto = armazenamento.getItem(CHAVE_CONVITE);
    if (!bruto) return false;
    const quando = Number(bruto);
    if (!Number.isFinite(quando)) return false;
    return agora - quando < DIAS_SEM_CONVITE * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function dispensarConvite(agora: number, armazenamento: Pick<Storage, "setItem">): void {
  try {
    armazenamento.setItem(CHAVE_CONVITE, String(agora));
  } catch {
    // Armazenamento bloqueado (modo privado): o convite só reaparece na próxima visita.
  }
}
