import { useId, type ReactNode } from "react";
import type { FormaMascote, HumorMascote } from "@/lib/dominio/mascote";

const CONTORNO = "#24140c";
const PELO = "#a98260";
const FOCINHO = "#c7a67f";
const ESCURO = "#5e4228";
const LARANJA = "#f4862f";
const OURO = "#fbbf24";
const CX = 100;

const traco = { stroke: CONTORNO, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Linha({ d, largura, cor = CONTORNO }: { d: string; largura: number; cor?: string }) {
  return (
    <path
      d={d}
      fill="none"
      stroke={cor}
      strokeWidth={largura}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function BracoFlexionado({ lado, x, y, t }: { lado: 1 | -1; x: number; y: number; t: number }) {
  const ex = x + lado * (22 + t * 0.5);
  const ey = y + 12;
  const fx = ex + lado * 2;
  const fy = ey - (24 + t * 0.6);
  const raioPunho = t * 0.5 + 4;
  const mx = (x + ex) / 2;
  const my = (y + ey) / 2 - t * 0.4;
  const raioBiceps = t * 0.58;
  const d = `M${x} ${y} L${ex} ${ey} L${fx} ${fy}`;
  return (
    <g>
      <Linha d={d} largura={t + 7} />
      <circle cx={mx} cy={my} r={raioBiceps + 3.5} fill={CONTORNO} />
      <circle cx={fx} cy={fy} r={raioPunho + 3.5} fill={CONTORNO} />
      <Linha d={d} largura={t} cor={PELO} />
      <circle cx={mx} cy={my} r={raioBiceps} fill={PELO} />
      <circle cx={fx} cy={fy} r={raioPunho} fill={PELO} />
    </g>
  );
}

function BracoCaido({ lado, x, y, t }: { lado: 1 | -1; x: number; y: number; t: number }) {
  const d = `M${x} ${y} L${x + lado * 8} ${y + 20} L${x + lado * 10} ${y + 38}`;
  return (
    <g>
      <Linha d={d} largura={t + 6} />
      <Linha d={d} largura={t} cor={PELO} />
      <circle cx={x + lado * 10} cy={y + 38} r={t * 0.5 + 2} fill={PELO} />
    </g>
  );
}

function Toquinho({ lado, x, y }: { lado: 1 | -1; x: number; y: number }) {
  return (
    <ellipse
      cx={x + lado * 2}
      cy={y + 12}
      rx={7}
      ry={10}
      fill={PELO}
      {...traco}
      strokeWidth={3.5}
      transform={`rotate(${-18 * lado} ${x + lado * 2} ${y + 12})`}
    />
  );
}

function Chama({ x, y, k, atraso }: { x: number; y: number; k: number; atraso: number }) {
  const p = "M0 0 C-18 -4 -21 -26 -7 -44 C-5 -31 3 -30 5 -38 C17 -24 19 -4 0 0Z";
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g className="mascote-chama" style={{ animationDelay: `${atraso}s` }}>
        <path d={p} fill="#e8442a" />
        <path d={p} fill="#f7a21b" transform="scale(.74)" />
        <path d={p} fill="#ffe08a" transform="scale(.42)" />
      </g>
    </g>
  );
}

function Brilho({ x, y, k, atraso }: { x: number; y: number; k: number; atraso: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path
        className="mascote-brilho"
        style={{ animationDelay: `${atraso}s` }}
        fill="#ffe8a3"
        d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5Z"
      />
    </g>
  );
}

const NOMES_FORMA = ["Capivarinha", "Capivara", "Capivarão"];

export interface CapivaraoProps {
  forma: FormaMascote;
  humor?: HumorMascote;
  /** 0 a 3: brilho, sparkles e braços maiores. */
  pump?: 0 | 1 | 2 | 3;
  className?: string;
}

/** Mascote do ColaFit: o Capivarão. Todo o desenho vem de formas SVG, sem imagens externas. */
export function Capivarao({ forma, humor = "firme", pump = 0, className }: CapivaraoProps) {
  const uid = useId().replace(/:/g, "");
  const s = forma - 1;
  const seco = humor === "seco";
  const chamas = humor === "chamas";
  const bw = ([44, 50, 58] as const)[s]!;
  const bh = ([40, 47, 54] as const)[s]!;
  const cy = 178 - bh;
  const t = ([0, 13, 23] as const)[s]! + (pump >= 3 && !seco ? 3 : 0);
  const yOmbro = cy + 6;
  const yOlhos = cy - bh * 0.2;
  const yFaixa = cy - bh * 0.52;
  const rotulo = `${NOMES_FORMA[s]}${seco ? ", seco" : chamas ? ", em chamas" : ""}`;

  const olhos: ReactNode[] = [-1, 1].map((lado) => {
    const x = CX + lado * bw * 0.48;
    if (seco) return <Linha key={lado} d={`M${x - 6} ${yOlhos} H${x + 6}`} largura={3.6} />;
    return (
      <g key={lado}>
        <circle cx={x} cy={yOlhos} r={4.8} fill={CONTORNO} />
        <circle cx={x - 1.5} cy={yOlhos - 1.6} r={1.6} fill="#fff" />
        {s >= 1 && (
          <Linha
            d={`M${x + lado * 9} ${yOlhos - 9} L${x - lado * 7} ${yOlhos - 5}`}
            largura={3.4}
          />
        )}
      </g>
    );
  });

  return (
    <svg
      viewBox="-12 0 224 200"
      role="img"
      aria-label={`Capivarão: ${rotulo}`}
      className={className}
    >
      <defs>
        <radialGradient id={`${uid}p`}>
          <stop offset="0" stopColor="#ffb877" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffb877" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}f`}>
          <feColorMatrix type="saturate" values=".3" />
        </filter>
      </defs>

      <ellipse cx={CX} cy={190} rx={58} ry={7} fill="#000" opacity=".4" />

      {pump >= 1 && !seco && (
        <circle
          cx={CX}
          cy={125}
          r={70 + pump * 12}
          fill={`url(#${uid}p)`}
          opacity={0.35 + pump * 0.2}
        />
      )}
      {chamas && (
        <g>
          <Chama x={CX - bw - 8} y={184} k={1.5} atraso={0} />
          <Chama x={CX + bw + 8} y={184} k={1.5} atraso={0.13} />
          <Chama x={CX - bw - 34} y={184} k={1.15} atraso={0.26} />
          <Chama x={CX + bw + 34} y={184} k={1.15} atraso={0.39} />
          <Chama x={CX - bw + 4} y={150} k={1.8} atraso={0.2} />
          <Chama x={CX + bw - 4} y={150} k={1.8} atraso={0.33} />
        </g>
      )}

      <g className="mascote-flutua" filter={seco ? `url(#${uid}f)` : undefined}>
        {([-1, 1] as const).map((lado) => {
          const x = CX + lado * (bw + 2);
          if (seco)
            return <BracoCaido key={lado} lado={lado} x={x} y={yOmbro} t={Math.max(8, t * 0.75)} />;
          if (s === 0) return <Toquinho key={lado} lado={lado} x={x} y={yOmbro} />;
          return <BracoFlexionado key={lado} lado={lado} x={x} y={yOmbro} t={t} />;
        })}

        <ellipse
          cx={CX - bw * 0.5}
          cy={179}
          rx={14}
          ry={7}
          fill={ESCURO}
          {...traco}
          strokeWidth={4}
        />
        <ellipse
          cx={CX + bw * 0.5}
          cy={179}
          rx={14}
          ry={7}
          fill={ESCURO}
          {...traco}
          strokeWidth={4}
        />
        <ellipse
          cx={CX - bw * 0.78}
          cy={cy - bh + 4}
          rx={7}
          ry={6}
          fill={PELO}
          {...traco}
          strokeWidth={4}
        />
        <ellipse
          cx={CX + bw * 0.78}
          cy={cy - bh + 4}
          rx={7}
          ry={6}
          fill={PELO}
          {...traco}
          strokeWidth={4}
        />
        <rect
          x={CX - bw - 6}
          y={cy - bh}
          width={2 * bw + 12}
          height={2 * bh}
          rx={26}
          fill={PELO}
          {...traco}
          strokeWidth={4}
        />

        {s >= 1 && (
          <>
            <Linha d={`M${CX - bw - 5} ${yFaixa} H${CX + bw + 5}`} largura={13} />
            <Linha d={`M${CX - bw - 5} ${yFaixa} H${CX + bw + 5}`} largura={8} cor={LARANJA} />
          </>
        )}

        {olhos}

        <rect
          x={CX - bw * 0.55}
          y={cy + bh * 0.1}
          width={bw * 1.1}
          height={bh * 0.62}
          rx={12}
          fill={FOCINHO}
          {...traco}
          strokeWidth={3.5}
        />
        <rect
          x={CX - bw * 0.3}
          y={cy + bh * 0.1}
          width={bw * 0.6}
          height={bh * 0.22}
          rx={6}
          fill={ESCURO}
          {...traco}
          strokeWidth={3}
        />
        {seco ? (
          <Linha d={`M${CX - 14} ${cy + bh * 0.5 + 3} q4 -6 8 0 t8 0`} largura={3.2} />
        ) : (
          <Linha
            d={`M${CX - 9} ${cy + bh * 0.52} Q${CX} ${cy + bh * 0.62} ${CX + 9} ${cy + bh * 0.52}`}
            largura={3.2}
          />
        )}

        {s === 2 && (
          <>
            <Linha
              d={`M${CX - bw * 0.55} ${cy + bh * 0.62} Q${CX} ${cy + bh * 1.02} ${CX + bw * 0.55} ${cy + bh * 0.62}`}
              largura={4.5}
              cor={OURO}
            />
            <circle cx={CX} cy={cy + bh * 0.93} r={5} fill={OURO} {...traco} strokeWidth={3} />
          </>
        )}
      </g>

      {seco && (
        <path
          d={`M${CX + bw * 0.8} ${cy - bh * 0.6} q-8 12 -8 18 a8 8 0 0 0 16 0 q0 -6 -8 -18z`}
          fill="#7dd3fc"
          {...traco}
          strokeWidth={3}
        />
      )}
      {!seco && pump >= 2 && <Brilho x={CX + bw + 30} y={cy - bh * 0.6} k={1.1} atraso={0} />}
      {!seco && pump >= 3 && (
        <>
          <Brilho x={CX - bw - 26} y={cy - bh * 0.3} k={1.4} atraso={0.5} />
          <Brilho x={CX + bw + 22} y={cy + bh * 0.4} k={0.9} atraso={1} />
        </>
      )}
    </svg>
  );
}
