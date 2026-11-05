import { useMemo } from "react";
import { Flame } from "lucide-react";
import type { RegistroTreino } from "@/lib/dominio/constantes";
import { FORMAS_MASCOTE, calcularMascote, type EstadoMascote } from "@/lib/dominio/mascote";
import { Capivarao } from "./Capivarao";

const INICIAIS_SEMANA = ["S", "T", "Q", "Q", "S", "S", "D"];
const ROTULOS_SEMANA = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

const plural = (n: number, singular: string, plural: string) =>
  `${n} ${n === 1 ? singular : plural}`;

function mensagemMascote(e: EstadoMascote): string {
  if (e.total === 0) return "Registre o primeiro treino e o Capivarão começa a crescer.";
  if (e.humor === "seco")
    return "O Capivarão secou e voltou uma forma. Um treino hoje devolve tudo.";
  if (e.humor === "chamas")
    return `${plural(e.semanasSeguidas, "semana seguida", "semanas seguidas")}. O Capivarão está em chamas.`;
  if (e.diasNaSemana === 0) return "Semana em aberto. Um treino até domingo mantém a sequência.";
  if (e.pump >= 3) return "Pump no máximo. Cinco dias ou mais nesta semana.";
  if (e.pump === 2) return "Músculos inflados. Mais um dia e ele segue crescendo.";
  return "Sequência mantida. Cada dia a mais deixa ele mais forte.";
}

const ROTULO_HUMOR = { seco: "Seco", firme: "Firme", chamas: "Em chamas" } as const;

export function CartaoMascote({
  registros,
  hoje,
}: {
  registros: Pick<RegistroTreino, "data">[];
  hoje: string;
}) {
  const e = useMemo(() => calcularMascote(registros, hoje), [registros, hoje]);

  return (
    <section
      aria-label="Seu Capivarão"
      className="cartao grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-2 overflow-hidden p-4 min-[390px]:grid-cols-[6rem_minmax(0,1fr)]"
    >
      <div className="flex items-center self-center rounded-2xl">
        <Capivarao forma={e.formaExibida} humor={e.humor} pump={e.pump} className="h-auto w-full" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold leading-none">{e.nomeExibido}</h2>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Forma {e.formaExibida}/3 · {ROTULO_HUMOR[e.humor]}
            </p>
          </div>
          {e.semanasSeguidas > 0 && (
            <span className="pilula shrink-0 text-[11px]">
              {e.humor === "chamas" && <Flame className="size-3" aria-hidden />}
              {plural(e.semanasSeguidas, "semana", "semanas")}
            </span>
          )}
        </div>

        <div>
          <div
            role="progressbar"
            aria-label={e.proximaForma ? `Progresso para ${e.proximaForma.nome}` : "Forma máxima"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={e.progresso}
            className="h-1.5 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${e.progresso}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {e.humor === "seco"
              ? `Um treino devolve a ${FORMAS_MASCOTE.at(e.forma - 1)?.nome}`
              : e.proximaForma
                ? `${plural(e.proximaForma.faltam, "treino", "treinos")} para ${e.proximaForma.nome}`
                : `${plural(e.total, "treino", "treinos")}. Forma máxima.`}
          </p>
        </div>

        <ul className="flex gap-1" aria-label="Dias treinados nesta semana">
          {e.diasTreinados.map((treinou, i) => (
            <li key={i} className="flex-1 text-center text-[10px] text-muted-foreground">
              <span
                className={`mb-1 flex h-5 items-center justify-center rounded-md ${treinou ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                role="img"
                aria-label={`${ROTULOS_SEMANA[i]}: ${treinou ? "treinou" : "sem treino"}`}
              >
                {INICIAIS_SEMANA[i]}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="col-span-2 text-xs leading-relaxed text-muted-foreground">
        {mensagemMascote(e)}
      </p>
    </section>
  );
}
