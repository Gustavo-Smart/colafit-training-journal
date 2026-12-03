import type { GrupoMuscular } from "@/lib/dominio/constantes";
import { MONTAGENS } from "./montagens";
import { pose, sequencia, vaivem } from "./pose";
import type { Adereco, Motion, Pose, ZonaMuscular } from "./tipos";

/**
 * Padrões de movimento do manequim. Cada exercício do catálogo aponta para um destes
 * (ver resolver.ts). As poses seguem as convenções documentadas em tipos.ts.
 */

interface Definicao {
  id: string;
  rotulo: string;
  grupo: GrupoMuscular;
  primarios: readonly ZonaMuscular[];
  secundarios?: readonly ZonaMuscular[];
  aderecos?: readonly Adereco[];
  duracao?: number;
  ancora?: Motion["ancora"];
  pes?: Motion["pes"];
  vista?: Motion["vista"];
  alto?: boolean;
  neutra?: boolean;
  amostrar: Motion["amostrar"];
  dica: string;
}

const criar = (d: Definicao): Motion => ({
  secundarios: [],
  aderecos: [],
  duracao: 3.2,
  ancora: "chao",
  pes: "plano",
  vista: "diagonal",
  ...d,
});

const variante = (
  base: Motion,
  patch: Partial<Motion> & Pick<Motion, "id" | "rotulo">,
): Motion => ({
  ...base,
  ...patch,
});

/** 0 → 1 → 0 ao longo de uma volta completa. */
const onda = (fase: number) => (1 - Math.cos(2 * Math.PI * fase)) / 2;
const giro = (fase: number) => 2 * Math.PI * fase;

// Posturas-base reutilizadas ------------------------------------------------
const SUPINO = { raizY: 0.55, raizZ: 0.1, raizPitch: -90, ambos: { joelho: 90 } } as const;
const SENTADO = { raizY: 0.54, ambos: { quadrilFlex: 90, joelho: 90 } } as const;
const NA_PONTA_DOS_PES = { raizPitch: 80 } as const;

// ---------------------------------------------------------------------------
// PEITO
// ---------------------------------------------------------------------------
const supinoReto = criar({
  id: "supino-reto",
  rotulo: "Supino reto",
  grupo: "Peito",
  primarios: ["peitoral"],
  secundarios: ["ombros", "triceps"],
  aderecos: ["banco", "barra"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 90, cotovelo: 5 } }),
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 0, ombroAbd: 65, cotovelo: 85 } }),
  ),
  dica: "Desça a barra até a linha do peito, com os cotovelos a cerca de 45–70° do tronco, e empurre sem tirar o quadril do banco.",
});

const supinoHalteres = variante(supinoReto, {
  id: "supino-halteres",
  rotulo: "Supino com halteres",
  aderecos: ["banco", "halteres"],
  dica: "Desça os halteres até os lados do peito e suba juntando-os levemente no topo, sem bater um no outro.",
});

const INCLINADO = {
  raizY: 0.54,
  raizZ: 0,
  raizPitch: -45,
  ambos: { quadrilFlex: 45, joelho: 90 },
} as const;
const supinoInclinado = criar({
  id: "supino-inclinado",
  rotulo: "Supino inclinado",
  grupo: "Peito",
  primarios: ["peitoral"],
  secundarios: ["ombros", "triceps"],
  aderecos: ["banco", "barra"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...INCLINADO, ambos: { ...INCLINADO.ambos, ombroFlex: 135, cotovelo: 5 } }),
    pose({
      ...INCLINADO,
      ambos: { ...INCLINADO.ambos, ombroFlex: 45, ombroAbd: 65, cotovelo: 85 },
    }),
  ),
  dica: "Banco a 30–45°: a barra desce até a parte alta do peito e sobe em linha reta sobre os ombros.",
});
const supinoInclinadoHalteres = variante(supinoInclinado, {
  id: "supino-inclinado-halteres",
  rotulo: "Supino inclinado com halteres",
  aderecos: ["banco", "halteres"],
});

const crucifixo = criar({
  id: "crucifixo",
  neutra: true,
  rotulo: "Crucifixo",
  grupo: "Peito",
  primarios: ["peitoral"],
  secundarios: ["ombros"],
  aderecos: ["banco", "halteres"],
  ancora: "livre",
  vista: "diagonal",
  amostrar: vaivem(
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 90, cotovelo: 15 } }),
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 0, ombroAbd: 85, cotovelo: 30 } }),
  ),
  dica: "Abra os braços em arco, com os cotovelos levemente flexionados, até sentir o peito alongar; feche como quem abraça uma árvore.",
});
const crucifixoChao = variante(crucifixo, {
  id: "crucifixo-chao",
  rotulo: "Abertura de peito no chão",
  aderecos: ["halteres"],
  ancora: "chao",
});

const crossover = criar({
  id: "crossover",
  alto: true,
  rotulo: "Crossover na polia",
  grupo: "Peito",
  primarios: ["peitoral"],
  secundarios: ["ombros"],
  aderecos: ["polia-alta"],
  vista: "frontal",
  amostrar: vaivem(
    pose({
      tronco: 15,
      ambos: { ombroFlex: 20, ombroAbd: 80, cotovelo: 20, quadrilFlex: 10, joelho: 15 },
    }),
    pose({
      tronco: 20,
      ambos: { ombroFlex: 55, ombroAbd: 12, cotovelo: 20, quadrilFlex: 10, joelho: 15 },
    }),
  ),
  dica: "Tronco levemente inclinado: traga as mãos à frente do corpo em arco, contraindo o peito, e volte devagar.",
});

const flexao = criar({
  id: "flexao",
  rotulo: "Flexão de braço",
  grupo: "Peito",
  primarios: ["peitoral"],
  secundarios: ["triceps", "ombros", "abdomen"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...NA_PONTA_DOS_PES, ambos: { ombroFlex: 80, cotovelo: 5 } }),
    pose({ raizPitch: 84, ambos: { ombroFlex: 30, cotovelo: 105 } }),
  ),
  dica: "Corpo em linha reta da cabeça aos calcanhares: desça até o peito quase tocar o chão e empurre sem arquear a lombar.",
});
const flexaoJoelho = variante(flexao, {
  id: "flexao-joelho",
  rotulo: "Flexão com apoio no joelho",
  amostrar: vaivem(
    pose({ raizPitch: 72, ambos: { ombroFlex: 72, cotovelo: 5, joelho: 100 } }),
    pose({ raizPitch: 80, ambos: { ombroFlex: 30, cotovelo: 105, joelho: 100 } }),
  ),
  dica: "Apoie os joelhos no chão mantendo o tronco alinhado; é uma progressão para a flexão completa.",
});

const mergulhoParalelas = criar({
  id: "mergulho-paralelas",
  rotulo: "Mergulho nas paralelas",
  grupo: "Peito",
  primarios: ["peitoral", "triceps"],
  secundarios: ["ombros"],
  aderecos: ["paralelas"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      raizY: 1.08,
      ambos: { ombroFlex: -5, ombroAbd: 8, cotovelo: 5, quadrilFlex: -5, joelho: 90 },
    }),
    pose({
      raizY: 0.84,
      tronco: 25,
      ambos: { ombroFlex: 5, ombroAbd: 20, cotovelo: 95, quadrilFlex: -5, joelho: 90 },
    }),
  ),
  dica: "Incline o tronco à frente para enfatizar o peito; desça até os cotovelos formarem cerca de 90° e empurre as barras para baixo.",
});

// ---------------------------------------------------------------------------
// COSTAS
// ---------------------------------------------------------------------------
const puxadaFrente = criar({
  id: "puxada-frente",
  alto: true,
  rotulo: "Puxada na polia alta",
  grupo: "Costas",
  primarios: ["dorsal"],
  secundarios: ["biceps", "trapezio", "antebracos"],
  aderecos: ["banco-sentado", "polia-alta"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...SENTADO, ambos: { ...SENTADO.ambos, ombroFlex: 165, ombroAbd: 25, cotovelo: 5 } }),
    pose({
      ...SENTADO,
      tronco: -12,
      ambos: { ...SENTADO.ambos, ombroFlex: 60, ombroAbd: 55, cotovelo: 105 },
    }),
  ),
  dica: "Puxe a barra até a altura do queixo/clavícula levando os cotovelos para baixo e para trás; evite balançar o tronco.",
});

const barraFixa = criar({
  id: "barra-fixa",
  alto: true,
  rotulo: "Barra fixa",
  grupo: "Costas",
  primarios: ["dorsal"],
  secundarios: ["biceps", "antebracos", "trapezio"],
  aderecos: ["barra-fixa"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ raizY: 1.2, ambos: { ombroFlex: 175, ombroAbd: 10, cotovelo: 3, joelho: 70 } }),
    pose({
      raizY: 1.6,
      tronco: -8,
      ambos: { ombroFlex: 80, ombroAbd: 30, cotovelo: 130, joelho: 70 },
    }),
  ),
  dica: "Comece com os braços estendidos, suba até o queixo passar a barra e desça de forma controlada, sem balançar as pernas.",
});

const remadaCurvada = criar({
  id: "remada-curvada",
  rotulo: "Remada curvada",
  grupo: "Costas",
  primarios: ["dorsal"],
  secundarios: ["trapezio", "biceps", "lombar", "posteriores"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({
      tronco: 62,
      pescoco: -30,
      ambos: { ombroFlex: 62, cotovelo: 3, quadrilFlex: 5, joelho: 25 },
    }),
    pose({
      tronco: 62,
      pescoco: -30,
      ambos: { ombroFlex: 12, cotovelo: 100, quadrilFlex: 5, joelho: 25 },
    }),
  ),
  dica: "Tronco inclinado com a coluna neutra: leve a barra em direção ao umbigo, aproximando as escápulas.",
});

const remadaUnilateral = criar({
  id: "remada-unilateral",
  neutra: true,
  rotulo: "Remada unilateral",
  grupo: "Costas",
  primarios: ["dorsal"],
  secundarios: ["trapezio", "biceps"],
  aderecos: ["halter"],
  vista: "lateral",
  amostrar: vaivem(
    pose({
      tronco: 72,
      pescoco: -35,
      e: { ombroFlex: 72, cotovelo: 3, quadrilFlex: 5, joelho: 20 },
      d: { ombroFlex: 72, cotovelo: 3, quadrilFlex: 5, joelho: 20 },
    }),
    pose({
      tronco: 72,
      pescoco: -35,
      e: { ombroFlex: 10, cotovelo: 95, quadrilFlex: 5, joelho: 20 },
      d: { ombroFlex: 72, cotovelo: 3, quadrilFlex: 5, joelho: 20 },
    }),
  ),
  dica: "Apoie a mão livre no banco, costas paralelas ao chão, e puxe o halter rente ao corpo até a altura do quadril.",
});

const remadaBaixa = criar({
  id: "remada-baixa",
  rotulo: "Remada baixa",
  grupo: "Costas",
  primarios: ["dorsal", "trapezio"],
  secundarios: ["biceps", "lombar", "antebracos"],
  aderecos: ["polia-baixa"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ tronco: 15, ambos: { quadrilFlex: 90, joelho: 12, ombroFlex: 90, cotovelo: 5 } }),
    pose({ tronco: -6, ambos: { quadrilFlex: 90, joelho: 12, ombroFlex: 25, cotovelo: 100 } }),
  ),
  dica: "Sentado com o peito aberto: puxe o triângulo até o abdômen, levando os cotovelos para trás, e retorne sem arredondar as costas.",
});

const remadaAlta = criar({
  id: "remada-alta",
  rotulo: "Remada alta",
  grupo: "Ombros",
  primarios: ["ombros", "trapezio"],
  secundarios: ["biceps"],
  aderecos: ["barra"],
  vista: "diagonal",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 8, cotovelo: 3 } }),
    pose({ ambos: { ombroFlex: 15, ombroAbd: 75, cotovelo: 125 } }),
  ),
  dica: "Suba a barra rente ao corpo até o peito, com os cotovelos acima das mãos; não passe da altura dos ombros.",
});

const encolhimento = criar({
  id: "encolhimento",
  rotulo: "Encolhimento de ombros",
  grupo: "Costas",
  primarios: ["trapezio"],
  secundarios: ["antebracos"],
  aderecos: ["barra"],
  duracao: 2.4,
  vista: "diagonal",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 3, cotovelo: 3 } }),
    pose({ pescoco: 8, ambos: { ombroFlex: 12, cotovelo: 22 } }),
  ),
  dica: "Eleve os ombros em direção às orelhas, segure 1 segundo e desça devagar; sem girar os ombros.",
});

const levantamentoTerra = criar({
  id: "terra",
  rotulo: "Levantamento terra",
  grupo: "Costas",
  primarios: ["lombar", "gluteos", "posteriores"],
  secundarios: ["dorsal", "trapezio", "quadriceps", "antebracos"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ tronco: 50, ambos: { quadrilFlex: 45, joelho: 75, ombroFlex: 50, cotovelo: 0 } }),
    pose({ tronco: 0, ambos: { quadrilFlex: 0, joelho: 0, ombroFlex: 0, cotovelo: 0 } }),
  ),
  dica: "Barra rente às pernas, coluna neutra: empurre o chão com os pés e estenda quadril e joelhos juntos.",
});

const stiff = criar({
  id: "stiff",
  rotulo: "Stiff / terra romeno",
  grupo: "Pernas",
  primarios: ["posteriores", "gluteos"],
  secundarios: ["lombar", "dorsal"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 0, cotovelo: 0, joelho: 5 } }),
    pose({ tronco: 72, ambos: { ombroFlex: 72, cotovelo: 0, joelho: 12, quadrilFlex: -5 } }),
  ),
  dica: "Joelhos quase estendidos: leve o quadril para trás deslizando a barra pelas coxas até sentir o posterior alongar.",
});

const crucifixoInvertido = criar({
  id: "crucifixo-invertido",
  rotulo: "Crucifixo invertido",
  grupo: "Ombros",
  primarios: ["ombros", "trapezio"],
  secundarios: ["dorsal"],
  aderecos: ["halteres"],
  vista: "frontal",
  amostrar: vaivem(
    pose({
      tronco: 62,
      pescoco: -30,
      ambos: { ombroFlex: 62, cotovelo: 15, quadrilFlex: 5, joelho: 25 },
    }),
    pose({
      tronco: 62,
      pescoco: -30,
      ambos: { ombroFlex: 25, ombroAbd: 80, cotovelo: 20, quadrilFlex: 5, joelho: 25 },
    }),
  ),
  dica: "Com o tronco inclinado, abra os braços até a linha dos ombros, como se fossem asas, sem usar o impulso das costas.",
});

const superman = criar({
  id: "superman",
  rotulo: "Superman",
  grupo: "Costas",
  primarios: ["lombar", "gluteos"],
  secundarios: ["dorsal", "trapezio", "posteriores"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ raizPitch: 90, ambos: { ombroFlex: 180 } }),
    pose({ raizPitch: 90, tronco: -22, pescoco: -12, ambos: { ombroFlex: 180, quadrilFlex: -22 } }),
  ),
  dica: "Deitado de bruços, eleve braços e pernas ao mesmo tempo, segure 1–2 segundos e volte com controle.",
});

// ---------------------------------------------------------------------------
// OMBROS
// ---------------------------------------------------------------------------
const desenvolvimento = criar({
  id: "desenvolvimento",
  alto: true,
  rotulo: "Desenvolvimento",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["triceps", "trapezio"],
  aderecos: ["halteres"],
  vista: "frontal",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 25, ombroAbd: 62, cotovelo: 130 } }),
    pose({ ambos: { ombroFlex: 170, ombroAbd: 12, cotovelo: 8 } }),
  ),
  dica: "Empurre os pesos acima da cabeça sem arquear a lombar, estendendo os cotovelos sem travá-los.",
});
const desenvolvimentoBarra = variante(desenvolvimento, {
  id: "desenvolvimento-barra",
  rotulo: "Desenvolvimento militar",
  aderecos: ["barra"],
  vista: "lateral",
});

const elevacaoLateral = criar({
  id: "elevacao-lateral",
  rotulo: "Elevação lateral",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["trapezio"],
  aderecos: ["halteres"],
  vista: "frontal",
  amostrar: vaivem(
    pose({ ambos: { ombroAbd: 8, cotovelo: 15 } }),
    pose({ ambos: { ombroAbd: 88, ombroHor: 8, cotovelo: 15 } }),
  ),
  dica: "Eleve os braços lateralmente até a altura dos ombros, com os cotovelos levemente flexionados, e desça sem balançar.",
});

const elevacaoFrontal = criar({
  id: "elevacao-frontal",
  rotulo: "Elevação frontal",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["peitoral"],
  aderecos: ["halteres"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 5, cotovelo: 10 } }),
    pose({ ambos: { ombroFlex: 90, cotovelo: 10 } }),
  ),
  dica: "Eleve os braços à frente até a altura dos ombros, sem inclinar o tronco para trás.",
});

// ---------------------------------------------------------------------------
// BÍCEPS
// ---------------------------------------------------------------------------
const roscaDireta = criar({
  id: "rosca-direta",
  rotulo: "Rosca direta",
  grupo: "Bíceps",
  primarios: ["biceps"],
  secundarios: ["antebracos"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 3, cotovelo: 3 } }),
    pose({ ambos: { ombroFlex: 3, cotovelo: 140 } }),
  ),
  dica: "Cotovelos fixos junto ao tronco: flexione sem balançar o corpo e desça devagar até estender os braços.",
});

const roscaAlternada = criar({
  id: "rosca-alternada",
  rotulo: "Rosca alternada",
  grupo: "Bíceps",
  primarios: ["biceps"],
  secundarios: ["antebracos"],
  aderecos: ["halteres"],
  duracao: 4,
  vista: "frontal",
  amostrar: (fase) =>
    pose({
      e: { ombroFlex: 3, cotovelo: 4 + 136 * onda(fase) },
      d: { ombroFlex: 3, cotovelo: 4 + 136 * onda(fase + 0.5) },
    }),
  dica: "Alterne os braços mantendo os cotovelos junto ao corpo; gire o punho ao subir para contrair mais o bíceps.",
});

const roscaMartelo = variante(roscaAlternada, {
  id: "rosca-martelo",
  neutra: true,
  rotulo: "Rosca martelo",
  duracao: 3.2,
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 3, cotovelo: 3 } }),
    pose({ ambos: { ombroFlex: 3, cotovelo: 135 } }),
  ),
  dica: "Pegada neutra (palmas voltadas uma para a outra): trabalha bíceps e antebraço; mantenha os cotovelos parados.",
});

const roscaScott = criar({
  id: "rosca-scott",
  rotulo: "Rosca Scott",
  grupo: "Bíceps",
  primarios: ["biceps"],
  secundarios: ["antebracos"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ tronco: 8, ambos: { ombroFlex: 48, cotovelo: 8 } }),
    pose({ tronco: 8, ambos: { ombroFlex: 48, cotovelo: 135 } }),
  ),
  dica: "Braços apoiados no banco Scott: o bíceps faz todo o trabalho; não estenda totalmente no fim para proteger o cotovelo.",
});

const roscaConcentrada = criar({
  id: "rosca-concentrada",
  rotulo: "Rosca concentrada",
  grupo: "Bíceps",
  primarios: ["biceps"],
  secundarios: ["antebracos"],
  aderecos: ["banco-sentado", "halter"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      ...SENTADO,
      tronco: 45,
      ambos: { ...SENTADO.ambos, ombroFlex: 45 },
      e: { ombroFlex: 45, cotovelo: 3 },
    }),
    pose({
      ...SENTADO,
      tronco: 45,
      ambos: { ...SENTADO.ambos, ombroFlex: 45 },
      e: { ombroFlex: 45, cotovelo: 140 },
    }),
  ),
  dica: "Sentado, apoie o cotovelo na parte interna da coxa e flexione o braço sem mexer o ombro.",
});

// ---------------------------------------------------------------------------
// TRÍCEPS
// ---------------------------------------------------------------------------
const tricepsCorda = criar({
  id: "triceps-corda",
  alto: true,
  rotulo: "Tríceps na polia",
  grupo: "Tríceps",
  primarios: ["triceps"],
  secundarios: ["antebracos"],
  aderecos: ["polia-alta"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ tronco: 10, ambos: { ombroFlex: 8, cotovelo: 120 } }),
    pose({ tronco: 10, ambos: { ombroFlex: 8, cotovelo: 4 } }),
  ),
  dica: "Cotovelos colados ao corpo: estenda os braços para baixo abrindo a corda no final e volte controlando.",
});

const tricepsTesta = criar({
  id: "triceps-testa",
  rotulo: "Tríceps testa",
  grupo: "Tríceps",
  primarios: ["triceps"],
  secundarios: ["ombros"],
  aderecos: ["banco", "barra"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 90, cotovelo: 5 } }),
    pose({ ...SUPINO, ambos: { ...SUPINO.ambos, ombroFlex: 80, cotovelo: 115 } }),
  ),
  dica: "Só os antebraços se movem: desça a barra em direção à testa e estenda os cotovelos sem abri-los.",
});

const tricepsFrances = criar({
  id: "triceps-frances",
  alto: true,
  rotulo: "Tríceps francês",
  grupo: "Tríceps",
  primarios: ["triceps"],
  secundarios: ["ombros"],
  aderecos: ["halteres"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 172, ombroAbd: 8, cotovelo: 8 } }),
    pose({ ambos: { ombroFlex: 160, ombroAbd: 8, cotovelo: 140 } }),
  ),
  dica: "Com os cotovelos apontando para cima, desça o peso atrás da cabeça e estenda os braços sem abrir os cotovelos.",
});

const tricepsCoice = criar({
  id: "triceps-coice",
  neutra: true,
  rotulo: "Tríceps coice",
  grupo: "Tríceps",
  primarios: ["triceps"],
  aderecos: ["halteres"],
  vista: "lateral",
  amostrar: vaivem(
    pose({
      tronco: 60,
      pescoco: -30,
      ambos: { ombroFlex: 90, cotovelo: 95, quadrilFlex: 5, joelho: 25 },
    }),
    pose({
      tronco: 60,
      pescoco: -30,
      ambos: { ombroFlex: 90, cotovelo: 4, quadrilFlex: 5, joelho: 25 },
    }),
  ),
  dica: "Braço rente ao tronco e paralelo ao chão: estenda o cotovelo levando o peso para trás e contraia o tríceps.",
});

const mergulhoBanco = criar({
  id: "mergulho-banco",
  rotulo: "Mergulho no banco",
  grupo: "Tríceps",
  primarios: ["triceps"],
  secundarios: ["peitoral", "ombros"],
  aderecos: ["banco-baixo"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: -25, cotovelo: 5, quadrilFlex: 70, joelho: 8 } }),
    pose({ ambos: { ombroFlex: -75, cotovelo: 95, quadrilFlex: 70, joelho: 8 } }),
  ),
  dica: "Mãos no banco atrás do corpo: desça flexionando os cotovelos até 90° mantendo as costas rentes ao banco.",
});

// ---------------------------------------------------------------------------
// PERNAS
// ---------------------------------------------------------------------------
const AGACHADO = { tronco: 38, ambos: { quadrilFlex: 100, joelho: 112 } } as const;
const agachamento = criar({
  id: "agachamento",
  rotulo: "Agachamento",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["posteriores", "lombar", "abdomen"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 5, cotovelo: 5 } }),
    pose({ ...AGACHADO, ambos: { ...AGACHADO.ambos, ombroFlex: 85, cotovelo: 5 } }),
  ),
  dica: "Pés na largura dos ombros: desça levando o quadril para trás, joelhos na direção dos pés e peito aberto.",
});

const agachamentoBarra = criar({
  id: "agachamento-barra",
  rotulo: "Agachamento com barra",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["posteriores", "lombar", "abdomen"],
  aderecos: ["barra"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: -25, ombroAbd: 70, cotovelo: 125 } }),
    pose({
      ...AGACHADO,
      ambos: { ...AGACHADO.ambos, ombroFlex: -25, ombroAbd: 70, cotovelo: 125 },
    }),
  ),
  dica: "Barra apoiada no trapézio: desça com o tronco firme até as coxas ficarem paralelas ao chão e suba empurrando o chão.",
});

const agachamentoHalteres = variante(agachamento, {
  id: "agachamento-halteres",
  neutra: true,
  rotulo: "Agachamento com halteres",
  aderecos: ["halteres"],
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 3, cotovelo: 3 } }),
    pose({ ...AGACHADO, ambos: { ...AGACHADO.ambos, ombroFlex: 40, cotovelo: 5 } }),
  ),
});

const agachamentoSalto = criar({
  id: "agachamento-salto",
  alto: true,
  rotulo: "Agachamento com salto",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos", "panturrilhas"],
  secundarios: ["posteriores", "abdomen"],
  duracao: 2.4,
  vista: "lateral",
  amostrar: sequencia([
    pose({ ...AGACHADO, ambos: { ...AGACHADO.ambos, ombroFlex: 40, cotovelo: 5 } }),
    pose({ salto: 0.28, ambos: { ombroFlex: 170, tornozelo: 35, cotovelo: 5 } }),
  ]),
  dica: "Agache, exploda para cima estendendo tudo e aterrisse suavemente, já descendo para o próximo agachamento.",
});

const afundo = criar({
  id: "afundo",
  rotulo: "Afundo",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["posteriores", "panturrilhas"],
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      e: { quadrilFlex: 22, joelho: 12, tornozelo: 10 },
      d: { quadrilFlex: -22, joelho: 12 },
    }),
    pose({
      e: { quadrilFlex: 82, joelho: 90, tornozelo: -8 },
      d: { quadrilFlex: -12, joelho: 82, tornozelo: 0 },
    }),
  ),
  dica: "Passo largo à frente: desça até o joelho de trás quase tocar o chão, tronco ereto, e empurre com o pé da frente.",
});
const afundoBarra = variante(afundo, {
  id: "afundo-barra",
  rotulo: "Afundo com barra",
  aderecos: ["barra"],
  amostrar: (fase) =>
    pose({ ambos: { ombroFlex: -25, ombroAbd: 70, cotovelo: 125 } }, afundo.amostrar(fase)),
});

const STEP_A = pose({ ambos: { ombroFlex: 0 } });
const stepUp = criar({
  id: "step-up",
  rotulo: "Step up",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["panturrilhas", "posteriores"],
  aderecos: ["step"],
  ancora: "livre",
  pes: "livre",
  duracao: 4,
  vista: "lateral",
  amostrar: sequencia([
    STEP_A,
    pose({
      raizY: 1.0,
      raizZ: 0.12,
      e: { quadrilFlex: 62, joelho: 62 },
      d: { quadrilFlex: 0, joelho: 0 },
    }),
    pose({
      raizY: 1.27,
      raizZ: 0.4,
      e: { quadrilFlex: 0, joelho: 0 },
      d: { quadrilFlex: 40, joelho: 80 },
    }),
    pose({
      raizY: 1.0,
      raizZ: 0.12,
      e: { quadrilFlex: 62, joelho: 62 },
      d: { quadrilFlex: 0, joelho: 0 },
    }),
  ]),
  dica: "Suba no degrau empurrando com a perna da frente, sem impulso da outra, e desça devagar.",
});

const legPress = criar({
  id: "leg-press",
  rotulo: "Leg press",
  grupo: "Pernas",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["posteriores"],
  aderecos: ["banco"],
  ancora: "livre",
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      raizY: 0.58,
      raizZ: -0.45,
      raizPitch: -55,
      ambos: { quadrilFlex: 100, joelho: 120, ombroFlex: 20, cotovelo: 60 },
    }),
    pose({
      raizY: 0.58,
      raizZ: -0.45,
      raizPitch: -55,
      ambos: { quadrilFlex: 60, joelho: 8, ombroFlex: 20, cotovelo: 60 },
    }),
  ),
  dica: "Empurre a plataforma sem travar os joelhos no fim e sem descolar o quadril do assento ao descer.",
});

const cadeiraExtensora = criar({
  id: "cadeira-extensora",
  rotulo: "Cadeira extensora",
  grupo: "Pernas",
  primarios: ["quadriceps"],
  aderecos: ["banco-sentado"],
  ancora: "livre",
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    // Assento 2 cm mais alto que SENTADO: com a perna no rolo, os calcanhares não tocam o chão.
    pose({ ...SENTADO, raizY: 0.56, ambos: { ...SENTADO.ambos, ombroFlex: 20, cotovelo: 40 } }),
    pose({
      ...SENTADO,
      raizY: 0.56,
      ambos: { ...SENTADO.ambos, joelho: 4, ombroFlex: 20, cotovelo: 40 },
    }),
  ),
  dica: "Estenda os joelhos até quase alinhar a perna com a coxa, contraia o quadríceps e desça devagar.",
});

const cadeiraFlexora = criar({
  id: "cadeira-flexora",
  rotulo: "Cadeira flexora",
  grupo: "Pernas",
  primarios: ["posteriores"],
  secundarios: ["panturrilhas", "gluteos"],
  aderecos: ["banco-ventral"],
  ancora: "livre",
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({ raizY: 0.5, raizPitch: 90, raizZ: 0.1, ambos: { ombroFlex: 150, joelho: 4 } }),
    pose({ raizY: 0.5, raizPitch: 90, raizZ: 0.1, ambos: { ombroFlex: 150, joelho: 105 } }),
  ),
  dica: "Flexione os joelhos levando os calcanhares em direção aos glúteos, sem tirar o quadril do apoio.",
});

const panturrilha = criar({
  id: "panturrilha",
  rotulo: "Panturrilha em pé",
  grupo: "Pernas",
  primarios: ["panturrilhas"],
  duracao: 2.4,
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 3 } }),
    pose({ ambos: { ombroFlex: 3, tornozelo: 50 } }),
    0.2,
  ),
  dica: "Suba na ponta dos pés o máximo possível, segure 1 segundo e desça alongando bem a panturrilha.",
});

const pontePosicao = (pitch: number, flex: number, knee: number, braco: number) =>
  pose({ raizPitch: pitch, ambos: { quadrilFlex: flex, joelho: knee, ombroFlex: braco } });
const pontesGluteo = criar({
  id: "ponte-gluteo",
  rotulo: "Ponte de glúteo",
  grupo: "Pernas",
  primarios: ["gluteos"],
  secundarios: ["posteriores", "lombar"],
  vista: "lateral",
  amostrar: vaivem(pontePosicao(-90, 45, 100, 0), pontePosicao(-118, 0, 90, -28), 0.2),
  dica: "Empurre os calcanhares no chão e eleve o quadril até formar uma linha entre ombros e joelhos; contraia os glúteos no topo.",
});

// ---------------------------------------------------------------------------
// ABDÔMEN
// ---------------------------------------------------------------------------
const DEITADO_CHAO = { raizPitch: -90, ambos: { quadrilFlex: 45, joelho: 100 } } as const;
const abdominalSupra = criar({
  id: "abdominal",
  rotulo: "Abdominal supra",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ ...DEITADO_CHAO, ambos: { ...DEITADO_CHAO.ambos, ombroFlex: 60, cotovelo: 130 } }),
    pose({
      ...DEITADO_CHAO,
      tronco: 38,
      pescoco: 20,
      ambos: { ...DEITADO_CHAO.ambos, ombroFlex: 60, cotovelo: 130 },
    }),
  ),
  dica: "Eleve apenas as escápulas contraindo o abdômen; olhar para cima e queixo afastado do peito.",
});
const abdominalPeso = variante(abdominalSupra, {
  id: "abdominal-peso",
  rotulo: "Abdominal com peso",
  aderecos: ["halteres"],
});

const abdominalObliquo = criar({
  id: "abdominal-obliquo",
  rotulo: "Abdominal oblíquo",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  secundarios: ["lombar"],
  duracao: 4,
  vista: "diagonal",
  amostrar: (fase) =>
    pose({
      ...DEITADO_CHAO,
      tronco: 28,
      troncoRot: 32 * Math.sin(giro(fase)),
      pescoco: 15,
      ambos: { ...DEITADO_CHAO.ambos, ombroFlex: 100, ombroAbd: 55, cotovelo: 130 },
    }),
  dica: "Leve o ombro em direção ao joelho oposto girando o tronco; alterne os lados sem puxar o pescoço.",
});

const abdominalPolia = criar({
  id: "abdominal-polia",
  alto: true,
  rotulo: "Abdominal na polia",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  aderecos: ["polia-alta"],
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      tronco: 5,
      ambos: { quadrilFlex: 0, joelho: 90, ombroFlex: 150, ombroAbd: 10, cotovelo: 140 },
    }),
    pose({
      tronco: 70,
      pescoco: 25,
      ambos: { quadrilFlex: 0, joelho: 90, ombroFlex: 150, ombroAbd: 10, cotovelo: 140 },
    }),
  ),
  dica: "Ajoelhado, flexione o tronco arredondando a coluna e aproximando as costelas do quadril; o movimento vem do abdômen.",
});

const elevacaoPernas = criar({
  id: "elevacao-pernas",
  rotulo: "Elevação de pernas",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  secundarios: ["quadriceps"],
  vista: "lateral",
  amostrar: vaivem(
    pose({ raizPitch: -90, ambos: { quadrilFlex: 12, joelho: 3, ombroFlex: 0 } }),
    pose({ raizPitch: -90, ambos: { quadrilFlex: 92, joelho: 8, ombroFlex: 0 } }),
  ),
  dica: "Lombar rente ao chão: eleve as pernas até a vertical e desça devagar sem encostar os pés.",
});

const elevacaoPernasBarra = criar({
  id: "elevacao-pernas-barra",
  alto: true,
  rotulo: "Elevação de pernas na barra",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  secundarios: ["quadriceps", "antebracos"],
  aderecos: ["barra-fixa"],
  ancora: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      raizY: 1.2,
      ambos: { ombroFlex: 175, ombroAbd: 10, cotovelo: 3, quadrilFlex: 5, joelho: 5 },
    }),
    pose({
      raizY: 1.2,
      tronco: -6,
      ambos: { ombroFlex: 175, ombroAbd: 10, cotovelo: 3, quadrilFlex: 90, joelho: 20 },
    }),
  ),
  dica: "Pendurado, sem balançar: eleve as pernas até a linha do quadril contraindo o abdômen e desça com controle.",
});

const prancha = criar({
  id: "prancha",
  rotulo: "Prancha",
  grupo: "Abdômen",
  primarios: ["abdomen", "lombar"],
  secundarios: ["ombros", "gluteos"],
  duracao: 4,
  vista: "lateral",
  amostrar: vaivem(
    pose({ raizPitch: 82, ambos: { ombroFlex: 82, cotovelo: 90 } }),
    pose({ raizPitch: 80, pescoco: 0, ambos: { ombroFlex: 80, cotovelo: 92 } }),
    0.3,
  ),
  dica: "Cotovelos sob os ombros, corpo em linha reta: contraia abdômen e glúteos e respire sem deixar o quadril cair.",
});
const pranchaPeso = variante(prancha, { id: "prancha-peso", rotulo: "Prancha com peso" });

const bicicletaAr = criar({
  id: "bicicleta-ar",
  rotulo: "Bicicleta no ar",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  secundarios: ["quadriceps"],
  duracao: 3,
  pes: "livre",
  vista: "diagonal",
  amostrar: (fase) => {
    const s = Math.sin(giro(fase));
    return pose({
      raizPitch: -90,
      tronco: 24,
      troncoRot: 18 * s,
      pescoco: 12,
      ambos: { ombroFlex: 110, ombroAbd: 50, cotovelo: 130 },
      e: { quadrilFlex: 60 + 30 * s, joelho: 52 + 47 * s },
      d: { quadrilFlex: 60 - 30 * s, joelho: 52 - 47 * s },
    });
  },
  dica: "Alterne cotovelo e joelho opostos pedalando devagar, com a lombar no chão.",
});

const rotacaoTronco = criar({
  id: "rotacao-tronco",
  rotulo: "Rotação de tronco",
  grupo: "Abdômen",
  primarios: ["abdomen"],
  secundarios: ["lombar"],
  duracao: 4,
  vista: "frontal",
  amostrar: (fase) =>
    pose({
      troncoRot: 45 * Math.sin(giro(fase)),
      tronco: 6,
      ambos: { ombroFlex: 82, cotovelo: 45, ombroAbd: 6 },
    }),
  dica: "Pés firmes, quadril estável: gire o tronco de um lado ao outro, com os braços à frente do peito.",
});
const rotacaoTroncoPeso = variante(rotacaoTronco, {
  id: "rotacao-tronco-peso",
  rotulo: "Rotação de tronco com peso",
  aderecos: ["halteres"],
});

// ---------------------------------------------------------------------------
// CARDIO / CORPO INTEIRO
// ---------------------------------------------------------------------------
const passada = (amplitude: number, fase: number, quique: number): Pose => {
  const f = giro(fase);
  const perna = (deslocamento: number) => ({
    quadrilFlex: 35 * amplitude * Math.sin(f + deslocamento),
    joelho: 14 + 52 * amplitude * (0.5 + 0.5 * Math.cos(f + deslocamento)),
  });
  return pose({
    tronco: 7,
    salto: quique * Math.abs(Math.sin(f)),
    e: { ...perna(0), ombroFlex: -40 * amplitude * Math.sin(f), cotovelo: 90 },
    d: { ...perna(Math.PI), ombroFlex: 40 * amplitude * Math.sin(f), cotovelo: 90 },
  });
};
const corrida = criar({
  id: "corrida",
  rotulo: "Corrida",
  grupo: "Cardio",
  primarios: ["quadriceps", "gluteos", "panturrilhas"],
  secundarios: ["posteriores", "abdomen"],
  duracao: 1.1,
  pes: "livre",
  vista: "lateral",
  amostrar: (fase) => passada(1, fase, 0.05),
  dica: "Passada leve, tronco ligeiramente inclinado e braços em 90° balançando junto ao corpo.",
});
const caminhada = criar({
  id: "caminhada",
  rotulo: "Caminhada",
  grupo: "Cardio",
  primarios: ["quadriceps", "gluteos", "panturrilhas"],
  secundarios: ["posteriores"],
  duracao: 1.6,
  pes: "livre",
  vista: "lateral",
  amostrar: (fase) => passada(0.55, fase, 0),
  dica: "Passos firmes e cadenciados, com postura ereta e braços acompanhando a passada.",
});

const bicicleta = criar({
  id: "bicicleta",
  rotulo: "Bicicleta",
  grupo: "Cardio",
  primarios: ["quadriceps", "gluteos"],
  secundarios: ["posteriores", "panturrilhas"],
  aderecos: ["banco-sentado"],
  ancora: "livre",
  pes: "livre",
  duracao: 1.6,
  vista: "lateral",
  amostrar: (fase) => {
    const f = giro(fase);
    return pose({
      raizY: 0.82,
      raizZ: -0.1,
      tronco: 30,
      ambos: { ombroFlex: 50, cotovelo: 25 },
      e: { quadrilFlex: 62 + 28 * Math.sin(f), joelho: 80 - 38 * Math.cos(f) },
      d: { quadrilFlex: 62 - 28 * Math.sin(f), joelho: 80 + 38 * Math.cos(f) },
    });
  },
  dica: "Banco na altura do quadril, pedalada contínua e circular; mantenha o tronco estável e as mãos relaxadas.",
});

const pularCorda = criar({
  id: "pular-corda",
  alto: true,
  rotulo: "Pular corda",
  grupo: "Cardio",
  primarios: ["panturrilhas", "ombros"],
  secundarios: ["antebracos", "quadriceps"],
  duracao: 0.7,
  vista: "frontal",
  amostrar: (fase) =>
    pose({
      salto: 0.1 * Math.sin(Math.PI * fase) ** 2,
      ambos: {
        ombroAbd: 28,
        ombroFlex: 8,
        cotovelo: 80,
        tornozelo: 30 * Math.sin(Math.PI * fase) ** 2,
        joelho: 10,
      },
    }),
  dica: "Saltos curtos na ponta dos pés, cotovelos junto ao corpo e giro da corda feito pelos punhos.",
});

const polichinelo = criar({
  id: "polichinelo",
  alto: true,
  rotulo: "Polichinelo",
  grupo: "Cardio",
  primarios: ["ombros", "quadriceps", "panturrilhas"],
  secundarios: ["gluteos"],
  duracao: 1.2,
  vista: "frontal",
  amostrar: vaivem(
    pose({ ambos: { ombroAbd: 6, cotovelo: 3 } }),
    pose({ salto: 0.07, ambos: { ombroAbd: 160, cotovelo: 6, quadrilAbd: 24 } }),
    0.05,
  ),
  dica: "Salte abrindo pernas e braços ao mesmo tempo e feche pousando suavemente com os joelhos levemente flexionados.",
});

const mountainClimber = criar({
  id: "mountain-climber",
  rotulo: "Mountain climber",
  grupo: "Cardio",
  primarios: ["abdomen", "quadriceps"],
  secundarios: ["ombros", "gluteos"],
  duracao: 1.2,
  pes: "livre",
  vista: "lateral",
  amostrar: (fase) => {
    const s = Math.sin(giro(fase));
    const a = (1 + s) / 2;
    return pose({
      raizPitch: 62,
      ambos: { ombroFlex: 62, cotovelo: 3 },
      e: { quadrilFlex: 8 + 82 * a, joelho: 4 + 100 * a },
      d: { quadrilFlex: 8 + 82 * (1 - a), joelho: 4 + 100 * (1 - a) },
    });
  },
  dica: "Em posição de flexão, traga os joelhos ao peito de forma alternada e rápida, sem levantar o quadril.",
});

const BURPEE_PE = pose({ ambos: { ombroFlex: 5 } });
const BURPEE_AGACHADO = pose({
  tronco: 62,
  ambos: { quadrilFlex: 100, joelho: 120, ombroFlex: 75, cotovelo: 3 },
});
const burpee = criar({
  id: "burpee",
  alto: true,
  rotulo: "Burpee",
  grupo: "Corpo inteiro",
  primarios: ["peitoral", "quadriceps", "abdomen"],
  secundarios: ["ombros", "triceps", "gluteos", "panturrilhas"],
  duracao: 4,
  pes: "livre",
  vista: "lateral",
  amostrar: sequencia([
    BURPEE_PE,
    BURPEE_AGACHADO,
    pose({ raizPitch: 78, ambos: { ombroFlex: 78, cotovelo: 3 } }),
    BURPEE_AGACHADO,
    pose({ salto: 0.25, ambos: { ombroFlex: 170, tornozelo: 30 } }),
  ]),
  dica: "Agache, apoie as mãos, estenda as pernas em prancha, volte ao agachamento e salte com os braços para cima.",
});

// ---------------------------------------------------------------------------
// ALONGAMENTO E MOBILIDADE
// ---------------------------------------------------------------------------
const PAUSA_ALONGAMENTO = 0.3;
const alongamento = (
  d: Omit<Definicao, "amostrar" | "grupo" | "duracao" | "primarios"> & {
    primarios: readonly ZonaMuscular[];
    fim: Pose;
    inicio?: Pose;
    grupo?: GrupoMuscular;
  },
) => {
  const { fim, inicio, grupo, ...resto } = d;
  return criar({
    grupo: grupo ?? "Corpo inteiro",
    duracao: 6,
    ...resto,
    amostrar: vaivem(inicio ?? pose(), fim, PAUSA_ALONGAMENTO),
  });
};

const alongPosterior = alongamento({
  id: "along-posterior",
  rotulo: "Alongamento de posterior de coxa",
  primarios: ["posteriores", "lombar"],
  secundarios: ["panturrilhas"],
  vista: "lateral",
  fim: pose({
    tronco: 82,
    pescoco: 15,
    ambos: { ombroFlex: 82, cotovelo: 5, quadrilFlex: 0, joelho: 4 },
  }),
  dica: "Incline o tronco à frente com as costas alongadas e joelhos quase estendidos; segure 20–30 segundos sem balançar.",
});

const alongQuadriceps = alongamento({
  id: "along-quadriceps",
  rotulo: "Alongamento de quadríceps em pé",
  primarios: ["quadriceps"],
  secundarios: ["gluteos"],
  vista: "lateral",
  fim: pose({
    e: { quadrilFlex: -8, joelho: 135, ombroFlex: -20, cotovelo: 55 },
    d: { ombroFlex: 40, ombroAbd: 35, cotovelo: 20 },
  }),
  dica: "Segure o pé com a mão e leve o calcanhar ao glúteo, mantendo os joelhos próximos e o quadril alinhado.",
});

const alongTriceps = alongamento({
  id: "along-triceps",
  rotulo: "Alongamento de tríceps",
  primarios: ["triceps"],
  secundarios: ["ombros", "dorsal"],
  vista: "frontal",
  fim: pose({
    e: { ombroFlex: 165, ombroAbd: 25, cotovelo: 148 },
    d: { ombroFlex: 135, ombroAbd: 30, cotovelo: 105 },
  }),
  dica: "Leve a mão às costas por trás da cabeça e empurre suavemente o cotovelo com a outra mão.",
});

const alongBracoCruzado = alongamento({
  id: "along-braco-cruzado",
  rotulo: "Alongamento de ombro cruzado",
  primarios: ["ombros"],
  secundarios: ["trapezio", "triceps"],
  vista: "frontal",
  fim: pose({
    e: { ombroAbd: 90, ombroHor: 140, cotovelo: 6 },
    d: { ombroAbd: 90, ombroHor: 120, cotovelo: 110 },
  }),
  dica: "Estenda um braço à frente do peito e puxe-o com o outro, sem girar o tronco.",
});

const alongPeitoral = alongamento({
  id: "along-peitoral",
  rotulo: "Alongamento peitoral",
  primarios: ["peitoral"],
  secundarios: ["ombros", "biceps"],
  vista: "frontal",
  fim: pose({
    troncoRot: -25,
    e: { ombroAbd: 90, ombroHor: -35, cotovelo: 8 },
    d: { ombroFlex: 10 },
  }),
  dica: "Apoie o antebraço ou a palma na parede na altura do ombro e gire o tronco para o lado oposto até sentir o peito alongar.",
});

const alongBiceps = alongamento({
  id: "along-biceps",
  rotulo: "Alongamento de bíceps e antebraço",
  primarios: ["biceps", "antebracos"],
  vista: "frontal",
  fim: pose({
    ambos: { ombroFlex: 75, ombroAbd: 20, cotovelo: 3 },
  }),
  dica: "Braços estendidos à frente com as palmas para cima ou apoiadas; puxe os dedos suavemente com a outra mão.",
});

const alongTrapezio = alongamento({
  id: "along-trapezio",
  rotulo: "Alongamento de trapézio",
  primarios: ["trapezio"],
  secundarios: ["ombros"],
  vista: "frontal",
  fim: pose({ pescoco: 28, troncoLat: 6, e: { ombroFlex: 165, ombroAbd: 35, cotovelo: 140 } }),
  dica: "Incline a cabeça para o lado com a mão apoiada de leve sobre ela, mantendo o ombro oposto baixo.",
});

const alongLateral = alongamento({
  id: "along-lateral",
  rotulo: "Alongamento lateral do tronco",
  primarios: ["dorsal", "abdomen"],
  vista: "frontal",
  fim: pose({
    troncoLat: -28,
    e: { ombroFlex: 170, ombroAbd: 8, cotovelo: 5 },
    d: { ombroAbd: 25, cotovelo: 60 },
  }),
  dica: "Um braço acima da cabeça: incline o tronco para o lado sem girar, sentindo o alongamento da lateral.",
});

const yogaFlow = criar({
  id: "yoga-flow",
  alto: true,
  rotulo: "Yoga flow leve",
  grupo: "Corpo inteiro",
  primarios: ["posteriores", "lombar", "ombros"],
  secundarios: ["abdomen", "dorsal"],
  duracao: 8,
  vista: "lateral",
  amostrar: sequencia([
    pose({ ambos: { ombroFlex: 178, ombroAbd: 10, cotovelo: 3 } }),
    pose({ tronco: 82, pescoco: 20, ambos: { ombroFlex: 82, cotovelo: 3, joelho: 6 } }),
    pose({ tronco: 82, pescoco: 20, ambos: { ombroFlex: 82, cotovelo: 3, joelho: 6 } }),
    pose({ ambos: { ombroFlex: 178, ombroAbd: 10, cotovelo: 3 } }),
  ]),
  dica: "Respire fundo: suba os braços inspirando e desça alongando a coluna ao expirar, com movimentos lentos.",
});

const circulosBracos = criar({
  id: "circulos-bracos",
  rotulo: "Círculos com os braços",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["trapezio", "peitoral"],
  duracao: 3,
  vista: "frontal",
  amostrar: (fase) => {
    const f = giro(fase);
    return pose({
      ambos: { ombroAbd: 82, ombroFlex: 25 * Math.cos(f), ombroHor: 25 * Math.sin(f), cotovelo: 4 },
    });
  },
  dica: "Braços abertos na altura dos ombros: faça círculos amplos e controlados, nos dois sentidos.",
});

const rotacaoOmbrosBastao = criar({
  id: "ombros-bastao",
  rotulo: "Rotação de ombros com bastão",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["peitoral", "dorsal"],
  aderecos: ["bastao"],
  duracao: 5,
  vista: "lateral",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 85, ombroAbd: 18, cotovelo: 3 } }),
    pose({ ambos: { ombroFlex: -50, ombroAbd: 18, cotovelo: 3 } }),
    0.1,
  ),
  dica: "Segure o bastão com pegada larga e leve-o da frente para trás passando por cima da cabeça, sem dobrar os cotovelos.",
});

const manguito = criar({
  id: "manguito-elastico",
  rotulo: "Mobilidade de manguito com elástico",
  grupo: "Ombros",
  primarios: ["ombros"],
  secundarios: ["dorsal"],
  aderecos: ["elastico"],
  duracao: 3,
  vista: "frontal",
  amostrar: vaivem(
    pose({ ambos: { ombroFlex: 0, cotovelo: 90, ombroHor: 5 } }),
    pose({ ambos: { ombroFlex: 0, cotovelo: 90, ombroHor: -60 } }),
  ),
  dica: "Cotovelos junto às costelas a 90°: gire os antebraços para fora esticando o elástico e volte devagar.",
});

const gatoCamelo = (() => {
  const base = {
    raizPitch: 90,
    raizZ: 0.1,
    ambos: { ombroFlex: 90, quadrilFlex: 90, joelho: 90 },
  } as const;
  return criar({
    id: "gato-camelo",
    rotulo: "Gato-camelo",
    grupo: "Corpo inteiro",
    primarios: ["lombar", "dorsal", "abdomen"],
    secundarios: ["trapezio"],
    duracao: 5,
    pes: "livre",
    vista: "lateral",
    amostrar: vaivem(
      // O ombro compensa a inclinação do tronco para os braços ficarem verticais.
      pose({ ...base, tronco: -22, pescoco: -25, ambos: { ...base.ambos, ombroFlex: 68 } }),
      pose({ ...base, tronco: 24, pescoco: 30, ambos: { ...base.ambos, ombroFlex: 114 } }),
      0.15,
    ),
    dica: "Em quatro apoios: arredonde a coluna expirando (gato) e depois arqueie-a inspirando (camelo), em movimento lento.",
  });
})();

const rotacaoToracica = criar({
  id: "rotacao-toracica",
  rotulo: "Mobilidade torácica com rotação",
  grupo: "Corpo inteiro",
  primarios: ["dorsal", "lombar"],
  secundarios: ["ombros", "abdomen"],
  duracao: 5,
  pes: "livre",
  vista: "lateral",
  amostrar: vaivem(
    pose({
      raizPitch: 90,
      raizZ: 0.1,
      ambos: { ombroFlex: 90, quadrilFlex: 90, joelho: 90 },
      e: { ombroFlex: 150, ombroAbd: 20, cotovelo: 120 },
    }),
    pose({
      raizPitch: 90,
      raizZ: 0.1,
      troncoRot: -50,
      ambos: { ombroFlex: 90, quadrilFlex: 90, joelho: 90 },
      e: { ombroFlex: 150, ombroAbd: 70, cotovelo: 120 },
    }),
    0.15,
  ),
  dica: "Em quatro apoios com a mão atrás da cabeça: gire o tronco abrindo o cotovelo para o teto e volte.",
});

const rotacaoQuadril = criar({
  id: "rotacao-quadril",
  rotulo: "Mobilidade de quadril",
  grupo: "Pernas",
  primarios: ["gluteos"],
  secundarios: ["quadriceps", "posteriores"],
  duracao: 4,
  pes: "livre",
  vista: "frontal",
  amostrar: (fase) => {
    const f = giro(fase);
    return pose({
      ambos: { ombroAbd: 25, cotovelo: 5 },
      e: { quadrilFlex: 70 + 18 * Math.cos(f), quadrilAbd: 35 + 28 * Math.sin(f), joelho: 95 },
    });
  },
  dica: "Eleve o joelho e desenhe círculos amplos com o quadril, apoiado em uma perna só; troque de lado.",
});

const rotacaoPunho = criar({
  id: "rotacao-punho",
  rotulo: "Rotação de punho",
  grupo: "Corpo inteiro",
  primarios: ["antebracos"],
  duracao: 2.4,
  vista: "frontal",
  amostrar: (fase) => {
    const f = giro(fase);
    return pose({
      ambos: {
        ombroFlex: 70,
        cotovelo: 65,
        ombroHor: 6 * Math.sin(f),
        ombroAbd: 8 + 6 * Math.cos(f),
      },
    });
  },
  dica: "Cotovelos junto ao corpo: gire os punhos desenhando círculos pequenos, nos dois sentidos.",
});

// ---------------------------------------------------------------------------
const CATALOGO: readonly Motion[] = [
  supinoReto,
  supinoHalteres,
  supinoInclinado,
  supinoInclinadoHalteres,
  crucifixo,
  crucifixoChao,
  crossover,
  flexao,
  flexaoJoelho,
  mergulhoParalelas,
  puxadaFrente,
  barraFixa,
  remadaCurvada,
  remadaUnilateral,
  remadaBaixa,
  remadaAlta,
  encolhimento,
  levantamentoTerra,
  stiff,
  crucifixoInvertido,
  superman,
  desenvolvimento,
  desenvolvimentoBarra,
  elevacaoLateral,
  elevacaoFrontal,
  roscaDireta,
  roscaAlternada,
  roscaMartelo,
  roscaScott,
  roscaConcentrada,
  tricepsCorda,
  tricepsTesta,
  tricepsFrances,
  tricepsCoice,
  mergulhoBanco,
  agachamento,
  agachamentoBarra,
  agachamentoHalteres,
  agachamentoSalto,
  afundo,
  afundoBarra,
  stepUp,
  legPress,
  cadeiraExtensora,
  cadeiraFlexora,
  panturrilha,
  pontesGluteo,
  abdominalSupra,
  abdominalPeso,
  abdominalObliquo,
  abdominalPolia,
  elevacaoPernas,
  elevacaoPernasBarra,
  prancha,
  pranchaPeso,
  bicicletaAr,
  rotacaoTronco,
  rotacaoTroncoPeso,
  corrida,
  caminhada,
  bicicleta,
  pularCorda,
  polichinelo,
  mountainClimber,
  burpee,
  alongPosterior,
  alongQuadriceps,
  alongTriceps,
  alongBracoCruzado,
  alongPeitoral,
  alongBiceps,
  alongTrapezio,
  alongLateral,
  yogaFlow,
  circulosBracos,
  rotacaoOmbrosBastao,
  manguito,
  gatoCamelo,
  rotacaoToracica,
  rotacaoQuadril,
  rotacaoPunho,
];

/** Catálogo com a montagem (equipamento fixo e contatos) anexada aos exercícios-piloto. */
export const MOTIONS: readonly Motion[] = CATALOGO.map((m) => {
  const montagem = MONTAGENS[m.id];
  return montagem ? { ...m, montagem } : m;
});

export const MOTION_POR_ID: ReadonlyMap<string, Motion> = new Map(MOTIONS.map((m) => [m.id, m]));
