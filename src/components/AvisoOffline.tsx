import { WifiOff } from "lucide-react";

import { useOnline } from "@/pwa/useOnline";

/** Faixa discreta no topo quando o aparelho fica sem internet. O app segue funcionando. */
export function AvisoOffline() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[env(safe-area-inset-top)]"
    >
      <p className="flex items-center gap-1.5 rounded-b-lg bg-secondary px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-secondary-foreground shadow">
        <WifiOff aria-hidden className="size-3" /> Sem conexão · tudo continua salvo aqui
      </p>
    </div>
  );
}
