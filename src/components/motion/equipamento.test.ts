import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PONTOS, type Estado, type Montagem, type Peca } from "@/lib/motions/montagem";
import { criarEquipamento, FOLGA_ASSENTO, FOLGA_ENCOSTO } from "./equipamento";

/** Montagem mínima só com peças: contatos e trajetória não importam para o equipamento. */
function montagem(pecas: Peca[]): Montagem {
  return { pecas, trajetoria: () => ({}), contatos: [] };
}

/** Referência do corpo: pelve a 0.58 m do chão, tronco reclinado 55° como no leg press. */
function refReclinada(pitchGraus = -55) {
  return {
    pelve: new THREE.Vector3(0, 0.58, -0.45),
    raizQ: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(THREE.MathUtils.degToRad(pitchGraus), 0, 0),
    ),
  };
}

const REF_EM_PE = {
  pelve: new THREE.Vector3(0, 0.54, 0),
  raizQ: new THREE.Quaternion(),
};

const PERTO = 6; // casas decimais (±1e-6)

function pos(eq: ReturnType<typeof criarEquipamento>, peca: string, nome: string) {
  return eq.ponto(peca, nome).posicao.clone();
}

const equipamentos: ReturnType<typeof criarEquipamento>[] = [];
function criar(pecas: Peca[]) {
  const eq = criarEquipamento(montagem(pecas));
  equipamentos.push(eq);
  return eq;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const eq of equipamentos.splice(0)) eq.dispose();
});

describe("barra", () => {
  const estado: Estado = { "barra.y": 1.0, "barra.z": 0.2 };

  it("põe as mãos em x = ±abertura/2 sobre a haste, na posição do estado", () => {
    const eq = criar([{ id: "barra", tipo: "barra", abertura: 0.8 }]);
    eq.aplicar(estado, REF_EM_PE);
    const e = eq.ponto("barra", "maoE");
    const d = eq.ponto("barra", "maoD");
    expect(e.posicao.x).toBeCloseTo(0.4, PERTO);
    expect(e.posicao.y).toBeCloseTo(1.0, PERTO);
    expect(e.posicao.z).toBeCloseTo(0.2, PERTO);
    expect(d.posicao.x).toBeCloseTo(-0.4, PERTO);
    expect(d.posicao.y).toBeCloseTo(1.0, PERTO);
    expect(d.posicao.z).toBeCloseTo(0.2, PERTO);
    expect(e.raio).toBeCloseTo(0.014, PERTO);
    expect(e.eixo.distanceTo(new THREE.Vector3(1, 0, 0))).toBeCloseTo(0, PERTO);
    expect(e.normal.length()).toBeCloseTo(1, PERTO);
  });

  it("move os pontos só pelo estado, sem depender de corpo nenhum", () => {
    const eq = criar([{ id: "barra", tipo: "barra", abertura: 0.8 }]);
    eq.aplicar(estado, REF_EM_PE);
    eq.aplicar({ "barra.y": 0.4, "barra.z": -0.3 }, refReclinada());
    const e = eq.ponto("barra", "maoE");
    expect(e.posicao.y).toBeCloseTo(0.4, PERTO);
    expect(e.posicao.z).toBeCloseTo(-0.3, PERTO);
  });

  it("desenha a haste e os discos na posição da barra (grupo sem deslocamento)", () => {
    const eq = criar([{ id: "barra", tipo: "barra", abertura: 0.8 }]);
    eq.aplicar(estado, REF_EM_PE);
    const caixa = new THREE.Box3().setFromObject(eq.grupo);
    expect(caixa.min.x).toBeCloseTo(-0.625, 2);
    expect(caixa.max.x).toBeCloseTo(0.625, 2);
    expect(caixa.max.y).toBeCloseTo(1.17, 2); // centro + raio do disco
  });
});

describe("polia", () => {
  it("põe as mãos na barra de puxada e o cabo vai até a roldana", () => {
    const eq = criar([{ id: "polia", tipo: "polia", alta: true, abertura: 0.9, assento: false }]);
    eq.aplicar({ "polia.y": 1.5, "polia.z": 0.3 }, REF_EM_PE);
    const e = eq.ponto("polia", "maoE");
    const d = eq.ponto("polia", "maoD");
    expect(e.posicao.toArray().map((v) => Number(v.toFixed(6)))).toEqual([0.45, 1.5, 0.3]);
    expect(d.posicao.x).toBeCloseTo(-0.45, PERTO);
    // O eixo da pegada é a barra (x); a normal é a direção do cabo, unitária, rumo à roldana.
    const roldana = new THREE.Vector3(0, 2.15, 0.15);
    const rumo = roldana
      .clone()
      .sub(new THREE.Vector3(0, 1.5, 0.3))
      .normalize();
    expect(e.normal.distanceTo(rumo)).toBeCloseTo(0, PERTO);
    expect(e.raio).toBeCloseTo(0.014, PERTO);
  });

  it("com assento, o quadril fica à folga da pelve ao longo da normal do assento", () => {
    const eq = criar([{ id: "polia", tipo: "polia", alta: true, abertura: 0.9, assento: true }]);
    const ref = REF_EM_PE;
    eq.aplicar({ "polia.y": 1.5, "polia.z": 0.3 }, ref);
    const q = eq.ponto("polia", "quadril");
    expect(q.normal.length()).toBeCloseTo(1, PERTO);
    const d = ref.pelve.clone().sub(q.posicao);
    expect(d.length()).toBeCloseTo(FOLGA_ASSENTO, PERTO);
    expect(d.normalize().distanceTo(q.normal)).toBeCloseTo(0, PERTO);
    expect(q.raio).toBe(0);
  });
});

describe("leg-press", () => {
  it("mantém peE/peD simétricos em x e a normal unitária", () => {
    const eq = criar([{ id: "lp", tipo: "leg-press" }]);
    eq.aplicar({ "lp.avanco": 0.2 }, refReclinada());
    const e = eq.ponto("lp", "peE");
    const d = eq.ponto("lp", "peD");
    expect(e.posicao.x).toBeCloseTo(0.11, PERTO);
    expect(d.posicao.x).toBeCloseTo(-0.11, PERTO);
    expect(e.posicao.y).toBeCloseTo(d.posicao.y, PERTO);
    expect(e.posicao.z).toBeCloseTo(d.posicao.z, PERTO);
    expect(e.normal.length()).toBeCloseTo(1, PERTO);
    expect(e.eixo.length()).toBeCloseTo(1, PERTO);
  });

  it("desloca a plataforma ao longo do eixo exatamente o avanço", () => {
    const eq = criar([{ id: "lp", tipo: "leg-press" }]);
    const ref = refReclinada();
    eq.aplicar({ "lp.avanco": 0.1 }, ref);
    const antes = pos(eq, "lp", "peE");
    const eixo = eq.ponto("lp", "peE").eixo.clone();
    eq.aplicar({ "lp.avanco": 0.35 }, ref);
    const depois = pos(eq, "lp", "peE");
    const delta = depois.clone().sub(antes);
    expect(delta.length()).toBeCloseTo(0.25, PERTO);
    expect(delta.normalize().distanceTo(eixo)).toBeCloseTo(0, PERTO);
    // O eixo não depende do avanço.
    expect(eq.ponto("lp", "peE").eixo.distanceTo(eixo)).toBeCloseTo(0, PERTO);
  });

  it("a plataforma é perpendicular ao deslizamento: a normal aponta contra o eixo", () => {
    const eq = criar([{ id: "lp", tipo: "leg-press" }]);
    eq.aplicar({ "lp.avanco": 0 }, refReclinada());
    const p = eq.ponto("lp", "peE");
    expect(p.normal.dot(p.eixo)).toBeCloseTo(-1, PERTO);
  });

  it("quadril e costas ficam à folga do osso da pelve, ao longo das normais", () => {
    const eq = criar([{ id: "lp", tipo: "leg-press" }]);
    const ref = refReclinada();
    eq.aplicar({ "lp.avanco": 0 }, ref);

    const q = eq.ponto("lp", "quadril");
    const dq = ref.pelve.clone().sub(q.posicao);
    expect(dq.length()).toBeCloseTo(FOLGA_ASSENTO, PERTO);
    expect(dq.normalize().distanceTo(q.normal)).toBeCloseTo(0, PERTO);

    // O encosto é inclinado como o tronco: a normal é a frente do tronco (+z local da raiz).
    const c = eq.ponto("lp", "costas");
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(ref.raizQ);
    expect(c.normal.distanceTo(frente)).toBeCloseTo(0, PERTO);
    // A referência das costas fica à altura do tronco; a folga é medida ao longo da normal.
    const dc = c.posicao.clone().sub(ref.pelve);
    const ao_longo_da_normal = dc.dot(c.normal);
    expect(ao_longo_da_normal).toBeCloseTo(-FOLGA_ENCOSTO, PERTO);
  });
});

describe("cadeira-extensora", () => {
  it("move o tornozelo em arco centrado no pivô ao variar a alavanca", () => {
    const eq = criar([{ id: "ext", tipo: "cadeira-extensora" }]);
    eq.aplicar({ "ext.alavanca": 0 }, REF_EM_PE);
    const inicio = pos(eq, "ext", "tornozeloE");
    // Pivô = interseção dos círculos: por simetria usamos o ponto médio em 3 ângulos.
    const amostras = [0, 30, 60, 90].map((g) => {
      eq.aplicar({ "ext.alavanca": g }, REF_EM_PE);
      return pos(eq, "ext", "tornozeloE");
    });
    // Todas as amostras estão no mesmo plano x e a distâncias iguais de um centro:
    // resolvemos o centro com as três primeiras e conferimos a quarta.
    const [p0, p1, p2, p3] = amostras as [
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
    ];
    expect(p0.distanceTo(inicio)).toBeCloseTo(0, PERTO);
    const centro = circuncentroYZ(p0, p1, p2);
    const r = Math.hypot(p0.y - centro.y, p0.z - centro.z);
    for (const p of [p0, p1, p2, p3]) {
      expect(p.x).toBeCloseTo(0.11, PERTO);
      expect(Math.hypot(p.y - centro.y, p.z - centro.z)).toBeCloseTo(r, PERTO);
    }
    expect(r).toBeCloseTo(0.45, 2); // comprimento da alavanca
    // O pivô fica na frente do assento e acima do tornozelo em repouso.
    expect(centro.z).toBeGreaterThan(REF_EM_PE.pelve.z);
    expect(centro.y).toBeGreaterThan(p0.y);
  });

  it("alavanca 90° estende a perna na horizontal à frente do pivô", () => {
    const eq = criar([{ id: "ext", tipo: "cadeira-extensora" }]);
    eq.aplicar({ "ext.alavanca": 0 }, REF_EM_PE);
    const p0 = pos(eq, "ext", "tornozeloE");
    eq.aplicar({ "ext.alavanca": 90 }, REF_EM_PE);
    const p90 = pos(eq, "ext", "tornozeloE");
    expect(p90.z).toBeGreaterThan(p0.z + 0.3);
    expect(p90.y).toBeGreaterThan(p0.y + 0.3);
    expect(pos(eq, "ext", "tornozeloD").x).toBeCloseTo(-0.11, PERTO);
  });

  it("quadril e costas ficam à folga da pelve", () => {
    const eq = criar([{ id: "ext", tipo: "cadeira-extensora" }]);
    eq.aplicar({ "ext.alavanca": 0 }, REF_EM_PE);
    const q = eq.ponto("ext", "quadril");
    expect(REF_EM_PE.pelve.distanceTo(q.posicao)).toBeCloseTo(FOLGA_ASSENTO, PERTO);
    const c = eq.ponto("ext", "costas");
    expect(c.normal.length()).toBeCloseTo(1, PERTO);
  });
});

describe("ponto", () => {
  it("lança para nome fora de PONTOS[tipo]", () => {
    const eq = criar([
      { id: "b", tipo: "barra", abertura: 0.8 },
      { id: "lp", tipo: "leg-press" },
    ]);
    eq.aplicar({ "b.y": 1, "b.z": 0, "lp.avanco": 0 }, REF_EM_PE);
    expect(() => eq.ponto("b", "quadril")).toThrow(/ponto/i);
    expect(() => eq.ponto("lp", "maoE")).toThrow(/ponto/i);
  });

  it("lança para peça inexistente", () => {
    const eq = criar([{ id: "b", tipo: "barra", abertura: 0.8 }]);
    expect(() => eq.ponto("nada", "maoE")).toThrow(/peça/i);
  });

  it("oferece exatamente os pontos de PONTOS para cada tipo", () => {
    const pecas: Peca[] = [
      { id: "b", tipo: "barra", abertura: 0.8 },
      { id: "p", tipo: "polia", alta: false, abertura: 0.6, assento: true },
      { id: "lp", tipo: "leg-press" },
      { id: "ext", tipo: "cadeira-extensora" },
    ];
    const eq = criar(pecas);
    eq.aplicar(
      { "b.y": 1, "b.z": 0, "p.y": 0.5, "p.z": 0.8, "lp.avanco": 0, "ext.alavanca": 0 },
      REF_EM_PE,
    );
    for (const p of pecas) {
      for (const nome of PONTOS[p.tipo]) {
        const ponto = eq.ponto(p.id, nome);
        expect(ponto.posicao.toArray().every(Number.isFinite)).toBe(true);
        expect(ponto.normal.length()).toBeCloseTo(1, PERTO);
        expect(ponto.eixo.length()).toBeCloseTo(1, PERTO);
      }
    }
  });
});

describe("aplicar", () => {
  it("pode ser chamado a cada quadro sem acumular objetos na cena", () => {
    const eq = criar([
      { id: "p", tipo: "polia", alta: true, abertura: 0.9, assento: true },
      { id: "lp", tipo: "leg-press" },
    ]);
    const contar = () => {
      let n = 0;
      eq.grupo.traverse(() => n++);
      return n;
    };
    eq.aplicar({ "p.y": 1.5, "p.z": 0.3, "lp.avanco": 0 }, REF_EM_PE);
    const antes = contar();
    const ponto = eq.ponto("p", "maoE");
    for (let i = 0; i < 50; i++) {
      eq.aplicar({ "p.y": 1.5 - i * 0.01, "p.z": 0.3, "lp.avanco": i * 0.005 }, REF_EM_PE);
    }
    expect(contar()).toBe(antes);
    expect(eq.ponto("p", "maoE")).toBe(ponto);
    expect(ponto.posicao.y).toBeCloseTo(1.5 - 49 * 0.01, PERTO);
  });

  it("projeta sombra em todas as malhas", () => {
    const eq = criar([
      { id: "b", tipo: "barra", abertura: 0.8 },
      { id: "p", tipo: "polia", alta: true, abertura: 0.9, assento: true },
      { id: "lp", tipo: "leg-press" },
      { id: "ext", tipo: "cadeira-extensora" },
    ]);
    let malhas = 0;
    eq.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        malhas++;
        expect(o.castShadow).toBe(true);
      }
    });
    expect(malhas).toBeGreaterThan(20);
  });
});

describe("dispose", () => {
  it("libera geometrias e materiais e pode ser chamado duas vezes", () => {
    const eq = criarEquipamento(
      montagem([
        { id: "b", tipo: "barra", abertura: 0.8 },
        { id: "p", tipo: "polia", alta: true, abertura: 0.9, assento: true },
        { id: "lp", tipo: "leg-press" },
        { id: "ext", tipo: "cadeira-extensora" },
      ]),
    );
    const malhas: THREE.Mesh[] = [];
    const materiais = new Set<THREE.Material>();
    eq.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      malhas.push(o);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materiais.add(m);
    });
    const geo = vi.spyOn(THREE.BufferGeometry.prototype, "dispose");
    const mat = vi.spyOn(THREE.Material.prototype, "dispose");
    eq.dispose();
    expect(geo.mock.calls.length).toBeGreaterThanOrEqual(malhas.length);
    expect(mat.mock.calls.length).toBeGreaterThanOrEqual(materiais.size);
    expect(() => eq.dispose()).not.toThrow();
  });
});

/** Centro do círculo que passa por três pontos do plano yz. */
function circuncentroYZ(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const d = 2 * (a.y * (b.z - c.z) + b.y * (c.z - a.z) + c.y * (a.z - b.z));
  const a2 = a.y * a.y + a.z * a.z;
  const b2 = b.y * b.y + b.z * b.z;
  const c2 = c.y * c.y + c.z * c.z;
  return {
    y: (a2 * (b.z - c.z) + b2 * (c.z - a.z) + c2 * (a.z - b.z)) / d,
    z: (a2 * (c.y - b.y) + b2 * (a.y - c.y) + c2 * (b.y - a.y)) / d,
  };
}
