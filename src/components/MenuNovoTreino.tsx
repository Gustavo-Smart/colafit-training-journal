import { Link } from "@tanstack/react-router";
import { Dumbbell, Plus, Repeat, X } from "lucide-react";
import { useState } from "react";

/** Botão flutuante (+) com atalhos para treino avulso e novo ciclo (RF-09). */
export function MenuNovoTreino({ data }: { data?: string | undefined }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--altura-nav)+1rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md">
      <div className="flex flex-col items-end gap-2 px-4">
        {aberto && (
          <div className="pointer-events-auto flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-2">
            <Link
              to="/planejar"
              search={data ? { modo: "treino", data } : { modo: "treino" }}
              className="btn btn-secundario border shadow-lg"
              onClick={fechar}
            >
              <Dumbbell className="size-4" /> Treino avulso
            </Link>
            <Link
              to="/planejar"
              search={{ modo: "ciclo" }}
              className="btn btn-secundario border shadow-lg"
              onClick={fechar}
            >
              <Repeat className="size-4" /> Novo ciclo de treino
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => setAberto((a) => !a)}
          aria-label={aberto ? "Fechar menu" : "Novo treino"}
          aria-expanded={aberto}
          className="fab btn btn-primario pointer-events-auto size-14 rounded-full p-0"
        >
          {aberto ? <X className="size-6" /> : <Plus className="size-6" />}
        </button>
      </div>
    </div>
  );
}
