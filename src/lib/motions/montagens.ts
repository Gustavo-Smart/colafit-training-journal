import { PECA_CHAO, trajetoriaPorQuadros, type Estado, type Montagem } from "./montagem";

/**
 * Montagens (equipamento fixo + contatos) dos exercícios-piloto. Cada exercício continua com a
 * sua `Pose` (tronco, pelve e manequim de fallback); a montagem só diz por onde as peças andam e
 * o que o corpo toca.
 *
 * As trajetórias seguem o ritmo de `vaivem` (pausa 0.12): parada em fase 0–0.06, ida até 0.44,
 * parada no pico até 0.56 e volta até 0.94. Os números foram calibrados com o atleta real
 * (posições de mundo das palmas, solas e tornozelos ao longo do ciclo).
 */

/** Quadros de ida e volta entre `inicio` (fase 0) e `pico` (fase 0.5), no ritmo de `vaivem`. */
function idaEVolta(inicio: Estado, pico: Estado): (fase: number) => Estado {
  return trajetoriaPorQuadros([
    { fase: 0, estado: inicio },
    { fase: 0.06, estado: inicio },
    { fase: 0.44, estado: pico },
    { fase: 0.56, estado: pico },
    { fase: 0.94, estado: inicio },
  ]);
}

/** Remada curvada: a barra sobe em linha reta, de pendurada até a altura do umbigo. */
const remadaCurvada: Montagem = {
  pecas: [{ id: "barra", tipo: "barra", abertura: 0.55 }],
  trajetoria: idaEVolta({ "barra.y": 0.82, "barra.z": 0.29 }, { "barra.y": 0.98, "barra.z": 0.32 }),
  contatos: [
    { parte: "maoE", peca: "barra", ponto: "maoE", tipo: "pegada", pegada: "pronada" },
    { parte: "maoD", peca: "barra", ponto: "maoD", tipo: "pegada", pegada: "pronada" },
    { parte: "peE", peca: PECA_CHAO, ponto: "plano", tipo: "apoio" },
    { parte: "peD", peca: PECA_CHAO, ponto: "plano", tipo: "apoio" },
  ],
};

/**
 * Puxada na polia alta: a barra desce na vertical, logo abaixo da roldana (z = 0.15), de acima
 * da cabeça até a altura da clavícula.
 */
const puxadaFrente: Montagem = {
  pecas: [{ id: "polia", tipo: "polia", alta: true, abertura: 0.55, assento: true }],
  trajetoria: idaEVolta({ "polia.y": 1.5, "polia.z": 0.15 }, { "polia.y": 1.12, "polia.z": 0.15 }),
  contatos: [
    { parte: "maoE", peca: "polia", ponto: "maoE", tipo: "pegada", pegada: "pronada" },
    { parte: "maoD", peca: "polia", ponto: "maoD", tipo: "pegada", pegada: "pronada" },
    { parte: "quadril", peca: "polia", ponto: "quadril", tipo: "apoio" },
  ],
};

/**
 * Leg press: a plataforma avança linearmente pelo trilho. Com avanço 0 a sola fica a 0.55 m da
 * pelve (joelho bem dobrado); no pico a perna fica quase estendida, sem travar o joelho.
 */
const legPress: Montagem = {
  pecas: [{ id: "lp", tipo: "leg-press" }],
  trajetoria: idaEVolta({ "lp.avanco": 0 }, { "lp.avanco": 0.41 }),
  contatos: [
    { parte: "peE", peca: "lp", ponto: "peE", tipo: "apoio" },
    { parte: "peD", peca: "lp", ponto: "peD", tipo: "apoio" },
    { parte: "quadril", peca: "lp", ponto: "quadril", tipo: "apoio" },
    { parte: "costas", peca: "lp", ponto: "costas", tipo: "apoio" },
  ],
};

/**
 * Folga do tornozelo na extensora (m): o ponto é o centro do rolo, então o osso do pé fica a
 * raio do rolo (0.04) + meia espessura do tornozelo (0.05) dele, ao longo da normal.
 */
const FOLGA_TORNOZELO = 0.09;

/**
 * Cadeira extensora: a alavanca gira de 12° (rolo quase pendurado, joelho a ~90°) a 92° (perna
 * quase estendida). O pivô fica no eixo do joelho, então a canela acompanha o rolo.
 */
const cadeiraExtensora: Montagem = {
  pecas: [{ id: "ext", tipo: "cadeira-extensora" }],
  trajetoria: idaEVolta({ "ext.alavanca": 12 }, { "ext.alavanca": 92 }),
  contatos: [
    {
      parte: "tornozeloE",
      peca: "ext",
      ponto: "tornozeloE",
      tipo: "apoio",
      folga: FOLGA_TORNOZELO,
    },
    {
      parte: "tornozeloD",
      peca: "ext",
      ponto: "tornozeloD",
      tipo: "apoio",
      folga: FOLGA_TORNOZELO,
    },
    { parte: "quadril", peca: "ext", ponto: "quadril", tipo: "apoio" },
    { parte: "costas", peca: "ext", ponto: "costas", tipo: "apoio" },
  ],
};

export const MONTAGENS: Readonly<Record<string, Montagem>> = {
  "remada-curvada": remadaCurvada,
  "puxada-frente": puxadaFrente,
  "leg-press": legPress,
  "cadeira-extensora": cadeiraExtensora,
};
