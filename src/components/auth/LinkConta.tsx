import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";

import { autenticacaoConfigurada } from "@/lib/auth/config";

/** Atalho para a tela da conta. Só aparece quando o login está configurado. */
export function LinkConta() {
  if (!autenticacaoConfigurada()) return null;
  return (
    <Link to="/conta" aria-label="Minha conta" className="btn btn-secundario size-12 shrink-0 p-0">
      <UserRound aria-hidden className="size-5" />
    </Link>
  );
}
