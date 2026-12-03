import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";

/** Moldura das telas de autenticação: marca, título e conteúdo, sem navegação do app. */
export function CartaoAuth({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
}) {
  return (
    <main className="px-5 pb-10 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1.5rem))] sm:px-6">
      <p className="mb-8 block font-display text-[2rem] font-extrabold leading-none tracking-[-0.04em]">
        colafit<span className="text-primary">.</span>
      </p>
      <h1 className="titulo-pagina">{titulo}</h1>
      {subtitulo && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitulo}</p>
      )}
      <div className="mt-8">{children}</div>
    </main>
  );
}

interface CampoProps extends Omit<ComponentProps<"input">, "id"> {
  rotulo: string;
  erro?: string | undefined;
}

/** Campo com rótulo visível e erro ligado por aria-describedby (leitores de tela leem o motivo). */
export function CampoTexto({ rotulo, erro, ...resto }: CampoProps) {
  const id = useId();
  const idErro = `${id}-erro`;
  return (
    <div>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input
        id={id}
        className="campo"
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        {...resto}
      />
      {erro && (
        <p id={idErro} role="alert" className="mt-1.5 text-xs text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Campo de senha com botão para mostrar/ocultar (digitar senha no celular é propenso a erro). */
export function CampoSenha({ rotulo, erro, ...resto }: CampoProps) {
  const id = useId();
  const idErro = `${id}-erro`;
  const [visivel, setVisivel] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <div className="relative">
        <input
          id={id}
          className="campo pr-12"
          type={visivel ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : undefined}
          {...resto}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visivel}
          className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
        >
          {visivel ? (
            <EyeOff aria-hidden className="size-4" />
          ) : (
            <Eye aria-hidden className="size-4" />
          )}
        </button>
      </div>
      {erro && (
        <p id={idErro} role="alert" className="mt-1.5 text-xs text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
