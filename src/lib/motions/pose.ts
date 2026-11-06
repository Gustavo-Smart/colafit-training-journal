import type { LadoPose, Motion, Pose, PoseParcial } from "./tipos";

const LADO_NEUTRO: LadoPose = {
  ombroFlex: 0,
  ombroAbd: 0,
  ombroHor: 0,
  cotovelo: 0,
  quadrilFlex: 0,
  quadrilAbd: 0,
  joelho: 0,
  tornozelo: 0,
};

/** Altura do quadril de pé: coxa + canela + tornozelo (metros). */
export const ALTURA_QUADRIL_EM_PE = 0.972;

export const POSE_NEUTRA: Pose = {
  raizY: ALTURA_QUADRIL_EM_PE,
  raizZ: 0,
  raizPitch: 0,
  tronco: 0,
  troncoRot: 0,
  troncoLat: 0,
  pescoco: 0,
  salto: 0,
  e: LADO_NEUTRO,
  d: LADO_NEUTRO,
};

/** Monta uma pose a partir de uma base, sobrescrevendo apenas o que foi informado. */
export function pose(parcial: PoseParcial = {}, base: Pose = POSE_NEUTRA): Pose {
  const { ambos, e, d, ...raiz } = parcial;
  return {
    ...base,
    ...raiz,
    e: { ...base.e, ...ambos, ...e },
    d: { ...base.d, ...ambos, ...d },
  };
}

const mistura = (a: number, b: number, k: number) => a + (b - a) * k;

function misturarLado(a: LadoPose, b: LadoPose, k: number): LadoPose {
  return {
    ombroFlex: mistura(a.ombroFlex, b.ombroFlex, k),
    ombroAbd: mistura(a.ombroAbd, b.ombroAbd, k),
    ombroHor: mistura(a.ombroHor, b.ombroHor, k),
    cotovelo: mistura(a.cotovelo, b.cotovelo, k),
    quadrilFlex: mistura(a.quadrilFlex, b.quadrilFlex, k),
    quadrilAbd: mistura(a.quadrilAbd, b.quadrilAbd, k),
    joelho: mistura(a.joelho, b.joelho, k),
    tornozelo: mistura(a.tornozelo, b.tornozelo, k),
  };
}

/** Interpolação linear entre duas poses (k = 0 → a, k = 1 → b). */
export function misturarPoses(a: Pose, b: Pose, k: number): Pose {
  return {
    raizY: mistura(a.raizY, b.raizY, k),
    raizZ: mistura(a.raizZ, b.raizZ, k),
    raizPitch: mistura(a.raizPitch, b.raizPitch, k),
    tronco: mistura(a.tronco, b.tronco, k),
    troncoRot: mistura(a.troncoRot, b.troncoRot, k),
    troncoLat: mistura(a.troncoLat, b.troncoLat, k),
    pescoco: mistura(a.pescoco, b.pescoco, k),
    salto: mistura(a.salto, b.salto, k),
    e: misturarLado(a.e, b.e, k),
    d: misturarLado(a.d, b.d, k),
  };
}

const suavizar = (x: number) => x * x * (3 - 2 * x);

/**
 * Movimento de ida e volta entre duas poses, com pausa nos extremos
 * (`pausa` = fração do ciclo parada em cada extremo).
 */
export function vaivem(inicio: Pose, fim: Pose, pausa = 0.12): (fase: number) => Pose {
  return (fase) => {
    const f = ((fase % 1) + 1) % 1;
    const triangular = f < 0.5 ? f * 2 : (1 - f) * 2;
    const t = Math.min(1, Math.max(0, (triangular - pausa) / (1 - 2 * pausa)));
    return misturarPoses(inicio, fim, suavizar(t));
  };
}

/** Percorre várias poses em sequência e volta à primeira (ciclo contínuo). */
export function sequencia(poses: readonly Pose[]): (fase: number) => Pose {
  return (fase) => {
    const f = ((fase % 1) + 1) % 1;
    const n = poses.length;
    const pos = f * n;
    const i = Math.floor(pos) % n;
    const a = poses[i] as Pose;
    const b = poses[(i + 1) % n] as Pose;
    return misturarPoses(a, b, suavizar(pos - Math.floor(pos)));
  };
}

/** Pose de um motion no instante `tempo` (segundos), repetindo a cada `duracao`. */
export function amostrarPose(motion: Pick<Motion, "amostrar" | "duracao">, tempo: number): Pose {
  const fase = tempo / motion.duracao;
  return motion.amostrar(((fase % 1) + 1) % 1);
}
