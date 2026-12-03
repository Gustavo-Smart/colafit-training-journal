import * as THREE from "three";
import { PONTOS, type Estado, type Montagem, type Peca } from "@/lib/motions/montagem";

/**
 * Equipamento procedural fixo no mundo: barra, polia, leg press e cadeira extensora.
 *
 * As peças nunca seguem as mãos: só `aplicar(estado, ref)` as move, e a trajetória do estado diz
 * quanto cada uma anda. Cada peça expõe pontos de contato nomeados (em coordenadas de mundo; o
 * grupo fica na origem) que o IK dos membros usa como alvo.
 *
 * Convenções: o personagem olha para +z, o lado E é +x, y é para cima, unidades em metros.
 *
 * Folgas de assento e encosto (assentos de leg press, extensora e polia com assento): o ponto
 * `quadril` fica a FOLGA_ASSENTO do osso `pelvis` (`ref.pelve`), medida ao longo da normal do
 * assento; o ponto `costas` fica a FOLGA_ENCOSTO da referência das costas, ao longo da normal do
 * encosto. A referência das costas é `ref.pelve + raizQ·(0, DESLOC_COSTAS, 0)`, isto é, um ponto
 * do tronco acima da pelve. Assento e encosto são posicionados só por `ref.pelve`, `ref.raizQ` e
 * deslocamentos fixos, então quem monta o `Contato` pode usar `folga = FOLGA_ASSENTO` ou
 * `FOLGA_ENCOSTO` e o corpo fica encostado. `atleta.ts` passa em `ref` a pelve do quadro atual
 * (já assentada) e a rotação da raiz, antes de resolver os contatos. Nos exercícios de máquina do
 * piloto a Pose não mexe a pelve, então `ref` fica constante e a máquina parada; numa máquina cuja
 * Pose mexa a pelve, assento e encosto acompanhariam o corpo (pendência da etapa 2).
 */

/** Afastamento (m) entre o osso da pelve e a superfície do assento, ao longo da normal. */
export const FOLGA_ASSENTO = 0.1;
/** Afastamento (m) entre a referência das costas e a superfície do encosto, ao longo da normal. */
export const FOLGA_ENCOSTO = 0.1;
/** Altura (m, ao longo do tronco) da referência das costas acima da pelve. */
export const DESLOC_COSTAS = 0.25;

/** Ponto de contato em coordenadas de mundo; válido após o último `aplicar`. */
export interface PontoEquipamento {
  posicao: THREE.Vector3;
  /** Eixo do cabo (pegadas), direção de deslizamento (plataforma) ou eixo lateral (assentos). */
  eixo: THREE.Vector3;
  /** Normal da superfície de apoio; nas pegadas, a direção em que a barra é puxada. */
  normal: THREE.Vector3;
  /** Raio do cabo (m); 0 quando o ponto não é pegada. */
  raio: number;
}

export interface EquipamentoCena {
  grupo: THREE.Group;
  /** Põe as peças na posição do estado e recalcula os pontos. Segura para chamar a cada quadro. */
  aplicar(estado: Estado, ref: { pelve: THREE.Vector3; raizQ: THREE.Quaternion }): void;
  ponto(peca: string, nome: string): PontoEquipamento;
  dispose(): void;
}

type Ref = Parameters<EquipamentoCena["aplicar"]>[1];

interface PecaMontada {
  pontos: Map<string, PontoEquipamento>;
  aplicar(estado: Estado, ref: Ref): void;
}

const GRAU = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

// Barra livre (proporções de `piloto.ts` e `manequim.ts`).
const BARRA_COMPRIMENTO = 1.25;
const RAIO_BARRA = 0.014;
const DISCO_RAIO = 0.17;
const DISCO_LARGURA = 0.045;
const DISCO_X = 0.525;

// Polia: roldana e coluna como em `manequim.ts`.
const PUXADA_LARGURA = 1.0;
const ROLDANA_ALTA = new THREE.Vector3(0, 2.15, 0.15);
const ROLDANA_BAIXA = new THREE.Vector3(0, 0.22, 1.15);

// Leg press: o trilho sobe 35° para a frente (+z); o encosto vem de `raizQ` (-55° no exercício).
const LP_TRILHO = 35 * GRAU;
/** Direção de deslizamento da plataforma (de dentro para fora da máquina). */
const LP_EIXO = new THREE.Vector3(0, Math.sin(LP_TRILHO), Math.cos(LP_TRILHO));
/** Direção "para cima" no plano da plataforma. */
const LP_CIMA = new THREE.Vector3(0, Math.cos(LP_TRILHO), -Math.sin(LP_TRILHO));
/** Normal do assento no referencial da raiz: com `raizPitch` -55° resulta num assento a 15° da horizontal. */
const LP_ASSENTO_LOCAL = new THREE.Vector3(0, Math.cos(40 * GRAU), Math.sin(40 * GRAU));
/** Distância (m) da pelve à plataforma, ao longo do trilho, com avanço 0. */
const LP_DIST_PLATAFORMA = 0.55;
const LP_PE_X = 0.11;

// Cadeira extensora.
const EXT_ALAVANCA = 0.45;
const EXT_ROLO_RAIO = 0.04;
const EXT_ROLO_X = 0.11;
/**
 * Pivô da alavanca em relação à pelve: no eixo do joelho do atleta sentado (calibrado com o
 * `atleta.glb` na pose da cadeira extensora: joelho ≈ pelve + (0, 0.02, 0.43)).
 */
const EXT_PIVO = new THREE.Vector3(0, 0.02, 0.43);
/** Recuo (m) da coluna de pesos atrás da pelve. */
const EXT_PILHA_Z = -0.55;

const LADOS_MAO = [
  ["maoE", 1],
  ["maoD", -1],
] as const;
const LADOS_PE = [
  ["peE", 1],
  ["peD", -1],
] as const;
const LADOS_TORNOZELO = [
  ["tornozeloE", 1],
  ["tornozeloD", -1],
] as const;

const novoPonto = (raio = 0): PontoEquipamento => ({
  posicao: new THREE.Vector3(),
  eixo: new THREE.Vector3(1, 0, 0),
  normal: new THREE.Vector3(0, 1, 0),
  raio,
});

function grandeza(estado: Estado, chave: string): number {
  const v = estado[chave];
  if (typeof v !== "number") throw new Error(`O estado não tem a grandeza "${chave}".`);
  return v;
}

/** Materiais, geometrias e ferramentas de desenho compartilhadas pelas peças de um equipamento. */
function criarOficina() {
  const grupo = new THREE.Group();
  grupo.name = "Equipamento";
  const geometrias: THREE.BufferGeometry[] = [];
  // Mesmas cores de `manequim.ts` (`matProp`, `matPlaca`, `matCabo`).
  const metal = new THREE.MeshStandardMaterial({
    color: "#9aa3b2",
    roughness: 0.5,
    metalness: 0.3,
  });
  const placa = new THREE.MeshStandardMaterial({ color: "#3b4252", roughness: 0.6 });
  const cabo = new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.4 });
  const materiais = [metal, placa, cabo];

  const malha = (geo: THREE.BufferGeometry, mat: THREE.Material, pai: THREE.Object3D) => {
    geometrias.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  /** Cilindro de eixo y; com `deitado`, de eixo x. */
  const cilindro = (
    r: number,
    comprimento: number,
    mat: THREE.Material,
    pai: THREE.Object3D,
    deitado = false,
  ) => {
    const m = malha(new THREE.CylinderGeometry(r, r, comprimento, 16), mat, pai);
    if (deitado) m.rotation.z = Math.PI / 2;
    return m;
  };
  const caixa = (l: number, a: number, p: number, mat: THREE.Material, pai: THREE.Object3D) =>
    malha(new THREE.BoxGeometry(l, a, p), mat, pai);

  const dir = new THREE.Vector3();
  /** Estica um cilindro de altura 1 (criado com comprimento 1) entre dois pontos do mundo. */
  const esticar = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
    dir.subVectors(b, a);
    const comprimento = Math.max(dir.length(), 0.001);
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.set(1, comprimento, 1);
    m.quaternion.setFromUnitVectors(Y, dir.divideScalar(comprimento));
  };

  let liberado = false;
  const dispose = () => {
    if (liberado) return;
    liberado = true;
    for (const g of geometrias) g.dispose();
    for (const m of materiais) m.dispose();
    grupo.clear();
  };
  return { grupo, metal, placa, cabo, cilindro, caixa, esticar, dispose };
}
type Oficina = ReturnType<typeof criarOficina>;

/**
 * Assento (e, se pedido, encosto) preso à pelve e às costas do corpo de referência. Calcula os
 * pontos `quadril` e `costas` conforme as folgas documentadas no topo do arquivo.
 */
function montarApoios(
  of: Oficina,
  opc: {
    /** Normal do assento no referencial da raiz. */
    assento: THREE.Vector3;
    encosto: boolean;
    largura: number;
    profundidade: number;
    /** Poste do assento até o chão. */
    poste: boolean;
  },
) {
  const quadril = novoPonto();
  const costas = novoPonto();
  const assento = of.caixa(opc.largura, 0.08, opc.profundidade, of.placa, of.grupo);
  const encosto = opc.encosto ? of.caixa(0.34, 0.62, 0.08, of.placa, of.grupo) : undefined;
  const poste = opc.poste ? of.cilindro(0.03, 1, of.metal, of.grupo) : undefined;

  const lateral = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const frente = new THREE.Vector3();
  const tronco = new THREE.Vector3();
  const chao = new THREE.Vector3();
  const base = new THREE.Matrix4();

  const atualizar = (ref: Ref) => {
    lateral.copy(X).applyQuaternion(ref.raizQ);
    normal.copy(opc.assento).applyQuaternion(ref.raizQ);
    quadril.normal.copy(normal);
    quadril.eixo.copy(lateral);
    quadril.posicao.copy(ref.pelve).addScaledVector(normal, -FOLGA_ASSENTO);

    frente.crossVectors(lateral, normal);
    assento.quaternion.setFromRotationMatrix(base.makeBasis(lateral, normal, frente));
    assento.position
      .copy(quadril.posicao)
      .addScaledVector(normal, -0.04)
      .addScaledVector(frente, 0.06);
    if (poste) {
      chao.set(assento.position.x, 0, assento.position.z);
      of.esticar(poste, chao, assento.position);
    }

    if (!encosto) return;
    tronco.copy(Y).applyQuaternion(ref.raizQ);
    normal.set(0, 0, 1).applyQuaternion(ref.raizQ);
    costas.normal.copy(normal);
    costas.eixo.copy(lateral);
    costas.posicao
      .copy(ref.pelve)
      .addScaledVector(tronco, DESLOC_COSTAS)
      .addScaledVector(normal, -FOLGA_ENCOSTO);
    encosto.quaternion.copy(ref.raizQ);
    encosto.position
      .copy(costas.posicao)
      .addScaledVector(normal, -0.04)
      .addScaledVector(tronco, 0.04);
  };
  return { quadril, costas, atualizar };
}

/** Barra livre com discos; o centro vem do estado (`<id>.y`, `<id>.z`), os pontos ficam em x = ±abertura/2. */
function montarBarra(of: Oficina, peca: Extract<Peca, { tipo: "barra" }>): PecaMontada {
  const barra = new THREE.Group();
  barra.name = peca.id;
  of.grupo.add(barra);
  of.cilindro(RAIO_BARRA, BARRA_COMPRIMENTO, of.metal, barra, true);
  for (const s of [1, -1]) {
    const disco = of.cilindro(DISCO_RAIO, DISCO_LARGURA, of.placa, barra, true);
    disco.position.x = s * DISCO_X;
  }
  const pontos = new Map([
    ["maoE", novoPonto(RAIO_BARRA)],
    ["maoD", novoPonto(RAIO_BARRA)],
  ]);
  return {
    pontos,
    aplicar(estado) {
      barra.position.set(0, grandeza(estado, `${peca.id}.y`), grandeza(estado, `${peca.id}.z`));
      for (const [nome, s] of LADOS_MAO) {
        const p = pontos.get(nome)!;
        p.posicao.set((s * peca.abertura) / 2, barra.position.y, barra.position.z);
        p.eixo.copy(X);
        p.normal.copy(Y);
      }
    },
  };
}

/** Polia com roldana e coluna fixas; só a barra de puxada (e o cabo) anda, conforme o estado. */
function montarPolia(of: Oficina, peca: Extract<Peca, { tipo: "polia" }>): PecaMontada {
  const roldana = peca.alta ? ROLDANA_ALTA : ROLDANA_BAIXA;
  const colunaZ = roldana.z + (peca.alta ? 0.85 : 0.1);
  of.caixa(0.12, 2.3, 0.1, of.placa, of.grupo).position.set(0, 1.15, colunaZ);
  if (peca.alta) {
    const braco = of.caixa(0.06, 0.06, colunaZ - roldana.z, of.placa, of.grupo);
    braco.position.set(0, roldana.y + 0.03, (colunaZ + roldana.z) / 2);
  }
  of.cilindro(0.06, 0.03, of.placa, of.grupo, true).position.copy(roldana);
  const largura = Math.max(PUXADA_LARGURA, peca.abertura + 0.1);
  const barra = of.cilindro(RAIO_BARRA, largura, of.metal, of.grupo, true);
  const fio = of.cilindro(0.006, 1, of.cabo, of.grupo);
  const apoios = peca.assento
    ? montarApoios(of, {
        assento: Y,
        encosto: false,
        largura: 0.36,
        profundidade: 0.36,
        poste: true,
      })
    : undefined;

  const pontos = new Map([
    ["maoE", novoPonto(RAIO_BARRA)],
    ["maoD", novoPonto(RAIO_BARRA)],
  ]);
  if (apoios) pontos.set("quadril", apoios.quadril);
  return {
    pontos,
    aplicar(estado, ref) {
      barra.position.set(0, grandeza(estado, `${peca.id}.y`), grandeza(estado, `${peca.id}.z`));
      of.esticar(fio, roldana, barra.position);
      for (const [nome, s] of LADOS_MAO) {
        const p = pontos.get(nome)!;
        p.posicao.set((s * peca.abertura) / 2, barra.position.y, barra.position.z);
        p.eixo.copy(X);
        // A normal é a direção do cabo, da barra para a roldana (para onde a carga puxa).
        p.normal.subVectors(roldana, barra.position);
        if (p.normal.lengthSq() < 1e-12) p.normal.copy(Y);
        p.normal.normalize();
      }
      apoios?.atualizar(ref);
    },
  };
}

/**
 * Leg press reclinado. O trilho é fixo (35° para cima, a frente); só o carro com a plataforma
 * anda, `<id>.avanco` metros ao longo do trilho. Origem do trilho na pelve: com avanço 0 a
 * plataforma fica a LP_DIST_PLATAFORMA da pelve, ao longo de LP_EIXO.
 */
function montarLegPress(of: Oficina, peca: Extract<Peca, { tipo: "leg-press" }>): PecaMontada {
  // Referencial do trilho: x lateral, y "cima" no plano da plataforma, z ao longo do trilho.
  const qTrilho = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(X, LP_CIMA, LP_EIXO),
  );
  const estrutura = new THREE.Group();
  estrutura.quaternion.copy(qTrilho);
  of.grupo.add(estrutura);
  for (const x of [0.25, -0.25]) {
    const trilho = of.cilindro(0.02, 1.6, of.metal, estrutura);
    trilho.rotation.x = Math.PI / 2;
    trilho.position.set(x, -0.3, 0.5);
  }
  const postes = [0.25, -0.25].flatMap((x) =>
    [-0.25, 1.2].map((z) => ({
      malha: of.cilindro(0.025, 1, of.placa, of.grupo),
      local: new THREE.Vector3(x, -0.3, z),
    })),
  );

  // O carro anda com o avanço; a face de apoio dos pés fica em z = 0 local.
  const carro = new THREE.Group();
  estrutura.add(carro);
  of.caixa(0.55, 0.4, 0.04, of.placa, carro).position.z = 0.02;
  of.caixa(0.5, 0.08, 0.3, of.placa, carro).position.set(0, -0.28, 0.2);
  of.cilindro(0.015, 0.9, of.metal, carro, true).position.set(0, -0.28, 0.2);
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const anilha = of.cilindro(0.2, 0.04, of.placa, carro, true);
      anilha.position.set(s * (0.34 + i * 0.05), -0.28, 0.2);
    }
  }

  const apoios = montarApoios(of, {
    assento: LP_ASSENTO_LOCAL,
    encosto: true,
    largura: 0.36,
    profundidade: 0.42,
    poste: false,
  });
  const pontos = new Map([
    ["peE", novoPonto()],
    ["peD", novoPonto()],
    ["quadril", apoios.quadril],
    ["costas", apoios.costas],
  ]);
  const ponta = new THREE.Vector3();
  const chaoDoPoste = new THREE.Vector3();
  return {
    pontos,
    aplicar(estado, ref) {
      const distancia = LP_DIST_PLATAFORMA + grandeza(estado, `${peca.id}.avanco`);
      estrutura.position.copy(ref.pelve);
      carro.position.z = distancia;
      for (const [nome, s] of LADOS_PE) {
        const p = pontos.get(nome)!;
        p.posicao.copy(ref.pelve).addScaledVector(LP_EIXO, distancia);
        p.posicao.x += s * LP_PE_X;
        p.eixo.copy(LP_EIXO);
        p.normal.copy(LP_EIXO).negate();
      }
      for (const poste of postes) {
        ponta.copy(poste.local).applyQuaternion(qTrilho).add(ref.pelve);
        of.esticar(poste.malha, chaoDoPoste.copy(ponta).setY(0), ponta);
      }
      apoios.atualizar(ref);
    },
  };
}

/**
 * Cadeira extensora sentada. A alavanca (`<id>.alavanca`, graus) gira em torno de um pivô na
 * frente do assento: 0° deixa o rolo pendurado abaixo do pivô (perna dobrada a 90°) e 90° o leva
 * à frente, na horizontal. O ponto de cada tornozelo é o centro do rolo.
 */
function montarExtensora(
  of: Oficina,
  peca: Extract<Peca, { tipo: "cadeira-extensora" }>,
): PecaMontada {
  const apoios = montarApoios(of, {
    assento: Y,
    encosto: true,
    largura: 0.4,
    profundidade: 0.4,
    poste: true,
  });
  const alavanca = new THREE.Group();
  of.grupo.add(alavanca);
  for (const s of [1, -1]) {
    const braco = of.cilindro(0.015, EXT_ALAVANCA, of.metal, alavanca);
    braco.position.set(s * 0.26, -EXT_ALAVANCA / 2, 0);
  }
  of.cilindro(EXT_ROLO_RAIO, 0.5, of.placa, alavanca, true).position.y = -EXT_ALAVANCA;
  of.cilindro(0.025, 0.6, of.metal, alavanca, true);

  const base = of.caixa(0.5, 0.04, 1.3, of.placa, of.grupo);
  const suportes = [0.34, -0.34].map((x) => ({
    x,
    malha: of.cilindro(0.03, 1, of.metal, of.grupo),
  }));
  const pilha = new THREE.Group();
  of.grupo.add(pilha);
  for (let i = 0; i < 6; i++) {
    of.caixa(0.3, 0.07, 0.18, of.placa, pilha).position.y = 0.1 + i * 0.08;
  }
  for (const x of [0.13, -0.13]) of.cilindro(0.012, 0.6, of.metal, pilha).position.set(x, 0.35, 0);

  const pontos = new Map([
    ["tornozeloE", novoPonto()],
    ["tornozeloD", novoPonto()],
    ["quadril", apoios.quadril],
    ["costas", apoios.costas],
  ]);
  const pivo = new THREE.Vector3();
  const chaoDoSuporte = new THREE.Vector3();
  const topoDoSuporte = new THREE.Vector3();
  return {
    pontos,
    aplicar(estado, ref) {
      const a = grandeza(estado, `${peca.id}.alavanca`) * GRAU;
      pivo.copy(ref.pelve).add(EXT_PIVO);
      alavanca.position.copy(pivo);
      alavanca.rotation.x = -a;
      for (const [nome, s] of LADOS_TORNOZELO) {
        const p = pontos.get(nome)!;
        p.posicao.set(
          s * EXT_ROLO_X,
          pivo.y - Math.cos(a) * EXT_ALAVANCA,
          pivo.z + Math.sin(a) * EXT_ALAVANCA,
        );
        // O rolo empurra a perna para a frente e para cima; a normal aponta do rolo para a canela.
        p.normal.set(0, -Math.sin(a), -Math.cos(a));
        p.eixo.copy(X);
      }
      base.position.set(0, 0.02, ref.pelve.z + 0.1);
      for (const s of suportes) {
        of.esticar(
          s.malha,
          chaoDoSuporte.set(s.x, 0, pivo.z),
          topoDoSuporte.set(s.x, pivo.y, pivo.z),
        );
      }
      pilha.position.set(0, 0, ref.pelve.z + EXT_PILHA_Z);
      apoios.atualizar(ref);
    },
  };
}

function montarPeca(of: Oficina, peca: Peca): PecaMontada {
  switch (peca.tipo) {
    case "barra":
      return montarBarra(of, peca);
    case "polia":
      return montarPolia(of, peca);
    case "leg-press":
      return montarLegPress(of, peca);
    case "cadeira-extensora":
      return montarExtensora(of, peca);
  }
}

export function criarEquipamento(montagem: Montagem): EquipamentoCena {
  const of = criarOficina();
  const pecas = new Map<string, { tipo: Peca["tipo"]; montada: PecaMontada }>();
  for (const peca of montagem.pecas) {
    pecas.set(peca.id, { tipo: peca.tipo, montada: montarPeca(of, peca) });
  }
  return {
    grupo: of.grupo,
    aplicar(estado, ref) {
      for (const { montada } of pecas.values()) montada.aplicar(estado, ref);
    },
    ponto(id, nome) {
      const peca = pecas.get(id);
      if (!peca) throw new Error(`Não existe a peça "${id}" neste equipamento.`);
      const ponto = PONTOS[peca.tipo].includes(nome) ? peca.montada.pontos.get(nome) : undefined;
      if (!ponto) throw new Error(`Não existe o ponto "${nome}" na peça "${id}" (${peca.tipo}).`);
      return ponto;
    },
    dispose: of.dispose,
  };
}
