import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Dumbbell, Plus, Repeat2, X } from "lucide-react";
import { useState } from "react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./ui/drawer";

/** Os mesmos atalhos do botão flutuante, agora no cabeçalho. */
export function MenuNovoTreino({ data }: { data?: string | undefined }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Drawer open={aberto} onOpenChange={setAberto} shouldScaleBackground={false}>
      <DrawerTrigger asChild>
        <button
          type="button"
          className="btn btn-primario size-12 shrink-0 p-0"
          aria-label="Novo treino"
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md rounded-t-3xl bg-card pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <DrawerHeader className="px-6 text-left">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle className="font-display text-3xl font-bold">
              O que vamos treinar?
            </DrawerTitle>
            <DrawerClose asChild>
              <button
                type="button"
                className="btn btn-fantasma size-11 p-0"
                aria-label="Fechar menu"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </div>
          <DrawerDescription>Escolha como organizar seu próximo treino.</DrawerDescription>
        </DrawerHeader>
        <div className="px-6">
          <Link
            to="/planejar"
            search={data ? { modo: "treino", data } : { modo: "treino" }}
            onClick={() => setAberto(false)}
            className="flex min-h-24 items-center gap-4 border-b py-4"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary">
              <Dumbbell className="size-5" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">Treino avulso</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Monte o treino de um dia.
              </span>
            </span>
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <Link
            to="/planejar"
            search={{ modo: "ciclo" }}
            onClick={() => setAberto(false)}
            className="flex min-h-24 items-center gap-4 py-4"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary">
              <Repeat2 className="size-5" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">Novo ciclo de treino</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Organize as próximas semanas.
              </span>
            </span>
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
