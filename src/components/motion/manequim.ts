import * as THREE from "three";
import type { Adereco, Motion, Pose, ZonaMuscular } from "@/lib/motions/tipos";
import { ZONAS_MUSCULARES } from "@/lib/motions/tipos";

const GRAU = Math.PI / 180;

/**
 * Medidas do manequim, em metros. Seguem as proporções do personagem `atleta.glb` para que o
 * manequim possa servir de esqueleto de referência (retarget) sem deslocar mãos e pés.
 */
const M = {
  tronco: 0.549,
  ombroY: 0.484,
  ombroX: 0.212,
  /** O ombro do atleta fica levemente atrás do plano dos quadris. */
  ombroZ: -0.029,
  braco: 0.251,
  antebraco: 0.243,
  /** Distância do punho ao ponto de pegada (palma). */
  palma: 0.07,
  quadrilX: 0.114,
  coxa: 0.43,
  canela: 0.456,
  pe: 0.086,
};

export const ALTURA_BANCO = 0.45;
const COR_CORPO = "#5d6572";
const COR_PROP = "#9aa3b2";

/** Pontos usados para apoiar o corpo no chão (posição local + raio). */
interface Sonda {
  no: THREE.Object3D;
  raio: number;
}

export interface Manequim {
  grupo: THREE.Group;
  /** Nós do esqueleto (para outros corpos copiarem a pose). */
  nos: {
    raiz: THREE.Group;
    tronco: THREE.Group;
    pescoco: THREE.Group;
    e: LadoNos;
    d: LadoNos;
  };
  /** Realça os músculos do motion e monta os adereços. */
  preparar(motion: Motion, corGrupo: string): void;
  aplicar(pose: Pose, motion: Motion): void;
  /** Esconde o corpo e o chão do manequim, mantendo adereços e esqueleto (outro corpo assume). */
  ocultarCorpo(): void;
  /**
   * Faz os adereços seguirem estes pontos (palmas de outro corpo) em vez das mãos do manequim.
   * `eixoAntebraco` é o eixo local do ponto que aponta do cotovelo para a mão.
   */
  definirMaos(e: THREE.Object3D, d: THREE.Object3D, eixoAntebraco?: THREE.Vector3): void;
  /** Reposiciona os adereços a partir da pose atual do manequim e das mãos definidas. */
  atualizarAderecos(motion: Motion): void;
  dispose(): void;
}

export type LadoNos = {
  ombro: THREE.Group;
  cotovelo: THREE.Group;
  mao: THREE.Group;
  quadril: THREE.Group;
  joelho: THREE.Group;
  pe: THREE.Group;
};

export function criarManequim(): Manequim {
  const grupo = new THREE.Group();
  const geometrias: THREE.BufferGeometry[] = [];
  const materiais: THREE.Material[] = [];

  const matCorpo = new THREE.MeshStandardMaterial({ color: COR_CORPO, roughness: 0.7 });
  const matProp = new THREE.MeshStandardMaterial({
    color: COR_PROP,
    roughness: 0.5,
    metalness: 0.3,
  });
  materiais.push(matCorpo, matProp);

  const mesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pai: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    geometrias.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };
  const capsula = (
    r: number,
    comprimento: number,
    pai: THREE.Object3D,
    y: number,
    esc?: [number, number, number],
  ) => {
    const m = mesh(new THREE.CapsuleGeometry(r, comprimento, 6, 12), matCorpo, pai, 0, y, 0);
    if (esc) m.scale.set(...esc);
    return m;
  };
  const no = (pai: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    pai.add(g);
    return g;
  };

  // Overlays musculares: um material por zona, só aparecem quando realçados.
  const zonas = new Map<ZonaMuscular, { mats: THREE.MeshStandardMaterial; malhas: THREE.Mesh[] }>();
  for (const z of ZONAS_MUSCULARES) {
    const mats = new THREE.MeshStandardMaterial({ color: COR_CORPO, roughness: 0.55 });
    materiais.push(mats);
    zonas.set(z, { mats, malhas: [] });
  }
  const musculo = (
    zona: ZonaMuscular,
    pai: THREE.Object3D,
    raio: number,
    pos: [number, number, number],
    esc: [number, number, number],
  ) => {
    const z = zonas.get(zona)!;
    const m = mesh(new THREE.SphereGeometry(raio, 16, 12), z.mats, pai, ...pos);
    m.scale.set(...esc);
    m.visible = false;
    z.malhas.push(m);
  };

  const sondas: Sonda[] = [];
  const sonda = (n: THREE.Object3D, raio: number) => sondas.push({ no: n, raio });

  // Raiz (pelvis) --------------------------------------------------------
  const raiz = no(grupo, 0, M.coxa + M.canela + M.pe, 0);
  const pelve = mesh(new THREE.SphereGeometry(0.13, 16, 12), matCorpo, raiz);
  pelve.scale.set(1.15, 0.8, 0.8);
  sonda(no(raiz, 0, 0, -0.06), 0.1);
  sonda(no(raiz, 0, 0, 0.06), 0.1);
  for (const lado of [1, -1]) {
    musculo("gluteos", raiz, 0.08, [lado * 0.065, -0.03, -0.075], [1, 1, 0.9]);
  }

  // Tronco ---------------------------------------------------------------
  const tronco = no(raiz);
  tronco.rotation.order = "YXZ";
  capsula(0.135, 0.34, tronco, 0.27, [1.15, 1, 0.72]);
  sonda(no(tronco, 0, 0.3, -0.08), 0.12);
  sonda(no(tronco, 0, 0.3, 0.08), 0.12);
  for (const lado of [1, -1]) {
    musculo("peitoral", tronco, 0.075, [lado * 0.08, 0.4, 0.075], [1.25, 0.95, 0.55]);
  }
  musculo("dorsal", tronco, 0.12, [0, 0.33, -0.075], [1.45, 1.5, 0.4]);
  musculo("trapezio", tronco, 0.07, [0, 0.53, -0.03], [2.4, 1, 1]);
  musculo("abdomen", tronco, 0.1, [0, 0.14, 0.078], [0.95, 1.25, 0.5]);
  musculo("lombar", tronco, 0.08, [0, 0.1, -0.08], [1.5, 0.9, 0.5]);

  const pescoco = no(tronco, 0, M.tronco, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.1, 10), matCorpo, pescoco, 0, 0.04, 0);
  const cabeca = mesh(new THREE.SphereGeometry(0.105, 18, 14), matCorpo, pescoco, 0, 0.17, 0.01);
  cabeca.scale.set(0.95, 1.1, 1);
  sonda(no(pescoco, 0, 0.17, 0), 0.1);

  // Braços e pernas -----------------------------------------------------
  const lados: Record<"e" | "d", LadoNos> = { e: {} as LadoNos, d: {} as LadoNos };
  for (const [chave, sinal] of [
    ["e", 1],
    ["d", -1],
  ] as const) {
    const ombro = no(tronco, sinal * M.ombroX, M.ombroY, M.ombroZ);
    ombro.rotation.order = "YZX";
    mesh(new THREE.SphereGeometry(0.052, 12, 10), matCorpo, ombro);
    musculo("ombros", ombro, 0.065, [0, -0.01, 0], [1, 1, 1]);
    capsula(0.04, M.braco - 0.08, ombro, -M.braco / 2);
    musculo("biceps", ombro, 0.04, [0, -0.115, 0.028], [1, 2.4, 0.9]);
    musculo("triceps", ombro, 0.04, [0, -0.115, -0.028], [1, 2.4, 0.9]);

    const cotovelo = no(ombro, 0, -M.braco, 0);
    mesh(new THREE.SphereGeometry(0.038, 10, 8), matCorpo, cotovelo);
    capsula(0.034, M.antebraco - 0.07, cotovelo, -M.antebraco / 2);
    musculo("antebracos", cotovelo, 0.04, [0, -0.1, 0], [1, 2.3, 1]);
    sonda(cotovelo, 0.04);

    const mao = no(cotovelo, 0, -(M.antebraco + M.palma), 0);
    mesh(new THREE.SphereGeometry(0.04, 10, 8), matCorpo, mao);
    sonda(mao, 0.04);

    const quadril = no(raiz, sinal * M.quadrilX, 0, 0);
    quadril.rotation.order = "ZXY";
    capsula(0.065, 0.3, quadril, -0.215);
    musculo("quadriceps", quadril, 0.062, [0, -0.2, 0.032], [1, 3, 0.9]);
    musculo("posteriores", quadril, 0.062, [0, -0.2, -0.034], [1, 3, 0.9]);

    const joelho = no(quadril, 0, -M.coxa, 0);
    mesh(new THREE.SphereGeometry(0.056, 12, 10), matCorpo, joelho);
    capsula(0.05, M.canela - 0.1, joelho, -M.canela / 2);
    musculo("panturrilhas", joelho, 0.05, [0, -0.13, -0.036], [1, 2.4, 0.95]);
    sonda(joelho, 0.06);

    const pe = no(joelho, 0, -M.canela, 0);
    mesh(new THREE.BoxGeometry(0.09, 0.07, 0.25), matCorpo, pe, 0, -M.pe + 0.035, 0.06);
    sonda(no(pe, 0, -M.pe, -0.05), 0.0);
    sonda(no(pe, 0, -M.pe, 0.17), 0.0);

    lados[chave] = { ombro, cotovelo, mao, quadril, joelho, pe };
  }

  // Cenário e adereços ---------------------------------------------------
  const cenario = new THREE.Group();
  grupo.add(cenario);
  const grupoAderecos = new THREE.Group();
  cenario.add(grupoAderecos);
  // Segue a raiz (pelve) para que o estofado do banco acompanhe o corpo mesmo com o corpo oculto.
  const seguidor = new THREE.Group();
  cenario.add(seguidor);
  const chaoSimples = new THREE.Group();
  cenario.add(chaoSimples);
  const maos = { e: lados.e.mao as THREE.Object3D, d: lados.d.mao as THREE.Object3D };
  // Nas mãos do manequim o antebraço desce pelo eixo −y local.
  const eixoAnte = new THREE.Vector3(0, -1, 0);

  const disco = mesh(
    new THREE.CircleGeometry(0.95, 48),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.05 }),
    chaoSimples,
  );
  disco.rotation.x = -Math.PI / 2;
  disco.position.y = 0.001;
  const anel = mesh(
    new THREE.RingGeometry(0.93, 0.95, 64),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.14 }),
    chaoSimples,
  );
  anel.rotation.x = -Math.PI / 2;
  anel.position.y = 0.002;

  let aderecosAtivos: readonly Adereco[] = [];
  let corDestaque = "#f97316";
  const dinamicos: { atualizar: (motion: Motion) => void }[] = [];
  const temporarios: THREE.Object3D[] = [];

  const limparAderecos = () => {
    for (const t of temporarios) t.parent?.remove(t);
    temporarios.length = 0;
    dinamicos.length = 0;
  };

  const cilindro = (r: number, comprimento: number, mat: THREE.Material, pai: THREE.Object3D) => {
    const g = new THREE.CylinderGeometry(r, r, comprimento, 14);
    geometrias.push(g);
    const m = new THREE.Mesh(g, mat);
    pai.add(m);
    temporarios.push(m);
    return m;
  };
  const caixa = (l: number, a: number, p: number, mat: THREE.Material, pai: THREE.Object3D) => {
    const g = new THREE.BoxGeometry(l, a, p);
    geometrias.push(g);
    const m = new THREE.Mesh(g, mat);
    pai.add(m);
    temporarios.push(m);
    return m;
  };
  const posMundo = (o: THREE.Object3D, alvo: THREE.Vector3) => o.getWorldPosition(alvo);

  /** Cilindro esticado entre dois pontos do mundo (cabos, postes). */
  const ligar = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const comprimento = Math.max(dir.length(), 0.001);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.scale.set(1, comprimento, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };

  const montarAderecos = (lista: readonly Adereco[]) => {
    limparAderecos();
    const matPlaca = new THREE.MeshStandardMaterial({ color: "#3b4252", roughness: 0.6 });
    const matCabo = new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.4 });
    materiais.push(matPlaca, matCabo);
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const qAux = new THREE.Quaternion();
    const dirAnte = new THREE.Vector3();
    const eixoCorpo = new THREE.Vector3();
    const EIXO_X = new THREE.Vector3(1, 0, 0);

    for (const item of lista) {
      if (item === "barra" || item === "bastao") {
        const larg = item === "barra" ? 1.25 : 1.05;
        const barra = cilindro(0.014, larg, matProp, grupoAderecos);
        barra.rotation.z = Math.PI / 2;
        const grupoBarra = new THREE.Group();
        grupoAderecos.add(grupoBarra);
        temporarios.push(grupoBarra);
        grupoBarra.add(barra);
        if (item === "barra") {
          for (const s of [1, -1]) {
            const p = cilindro(0.17, 0.045, matPlaca, grupoBarra);
            p.rotation.z = Math.PI / 2;
            p.position.x = s * (larg / 2 - 0.1);
          }
        }
        dinamicos.push({
          atualizar: () => {
            posMundo(maos.e, tmpA);
            posMundo(maos.d, tmpB);
            grupoBarra.position.addVectors(tmpA, tmpB).multiplyScalar(0.5);
          },
        });
      } else if (item === "halteres" || item === "halter") {
        const alvos = item === "halter" ? (["e"] as const) : (["e", "d"] as const);
        for (const lado of alvos) {
          const g = new THREE.Group();
          grupoAderecos.add(g);
          temporarios.push(g);
          const barra = cilindro(0.012, 0.16, matProp, g);
          barra.rotation.z = Math.PI / 2;
          for (const s of [1, -1]) {
            const p = cilindro(0.065, 0.04, matPlaca, g);
            p.rotation.z = Math.PI / 2;
            p.position.x = s * 0.08;
          }
          dinamicos.push({
            atualizar: (motion) => {
              posMundo(maos[lado], tmpA);
              g.position.copy(tmpA);
              // O cabo atravessa a mão: perpendicular ao antebraço, no eixo lateral do tronco
              // (ou frente-trás na pegada neutra), trocando de eixo se o antebraço o acompanhar.
              maos[lado].getWorldQuaternion(qAux);
              dirAnte.copy(eixoAnte).applyQuaternion(qAux).normalize();
              tronco.getWorldQuaternion(qAux);
              const lateral = eixoCorpo.set(1, 0, 0).applyQuaternion(qAux).clone();
              const frente = eixoCorpo.set(0, 0, 1).applyQuaternion(qAux).clone();
              let cabo = motion.neutra ? frente : lateral;
              if (Math.abs(cabo.dot(dirAnte)) > 0.75) cabo = cabo === frente ? lateral : frente;
              cabo.addScaledVector(dirAnte, -cabo.dot(dirAnte)).normalize();
              g.quaternion.setFromUnitVectors(EIXO_X, cabo);
            },
          });
        }
      } else if (item === "polia-alta" || item === "polia-baixa") {
        const alta = item === "polia-alta";
        const polia = new THREE.Vector3(0, alta ? 2.15 : 0.22, alta ? 0.15 : 1.15);
        // A coluna fica atrás da roldana, longe das pernas; na polia alta um braço leva o cabo até ela.
        const colunaZ = polia.z + (alta ? 0.85 : 0.1);
        const coluna = caixa(0.12, 2.3, 0.1, matPlaca, grupoAderecos);
        coluna.position.set(0, 1.15, colunaZ);
        if (alta) {
          const braco = caixa(0.06, 0.06, colunaZ - polia.z, matPlaca, grupoAderecos);
          braco.position.set(0, polia.y + 0.03, (colunaZ + polia.z) / 2);
        }
        const cabo = cilindro(0.006, 1, matCabo, grupoAderecos);
        dinamicos.push({
          atualizar: () => {
            posMundo(maos.e, tmpA);
            posMundo(maos.d, tmpB);
            tmpA.add(tmpB).multiplyScalar(0.5);
            ligar(cabo, polia, tmpA);
          },
        });
        const manopla = cilindro(0.012, 0.3, matProp, grupoAderecos);
        manopla.rotation.z = Math.PI / 2;
        dinamicos.push({
          atualizar: () => {
            posMundo(maos.e, tmpA);
            posMundo(maos.d, tmpB);
            manopla.position.addVectors(tmpA, tmpB).multiplyScalar(0.5);
          },
        });
      } else if (item === "barra-fixa") {
        const barra = cilindro(0.015, 1.1, matProp, grupoAderecos);
        barra.rotation.z = Math.PI / 2;
        barra.position.set(0, 2.25, 0.05);
        // Postes recuados e só do lado oposto à câmera inicial, para não cobrir o corpo na vista lateral.
        const poste = cilindro(0.025, 2.25, matPlaca, grupoAderecos);
        poste.position.set(0.55, 1.125, 0.05);
        const apoio = cilindro(0.025, 0.7, matPlaca, grupoAderecos);
        apoio.rotation.x = Math.PI / 2;
        apoio.position.set(0.55, 0.02, -0.3);
      } else if (item === "paralelas") {
        for (const s of [1, -1]) {
          const barra = cilindro(0.016, 0.9, matProp, grupoAderecos);
          barra.rotation.x = Math.PI / 2;
          barra.position.set(s * 0.26, 1.0, 0);
          const poste = cilindro(0.025, 1, matPlaca, grupoAderecos);
          poste.position.set(s * 0.26, 0.5, 0.4);
        }
      } else if (item === "step") {
        const c = caixa(0.6, 0.3, 0.35, matPlaca, grupoAderecos);
        c.position.set(0, 0.15, 0.45);
      } else if (item === "banco-baixo") {
        const c = caixa(0.6, 0.45, 0.35, matPlaca, grupoAderecos);
        c.position.set(0, 0.225, -0.3);
      } else if (item === "elastico") {
        const faixa = cilindro(0.007, 1, matCabo, grupoAderecos);
        dinamicos.push({
          atualizar: () => {
            posMundo(maos.e, tmpA);
            posMundo(maos.d, tmpB);
            ligar(faixa, tmpA, tmpB);
          },
        });
      } else if (item === "banco" || item === "banco-sentado" || item === "banco-ventral") {
        const sentado = item === "banco-sentado";
        const ventral = item === "banco-ventral";
        // Deitado: o estofado fica preso às costas (filho da raiz, acompanha a inclinação).
        // Sentado: o estofado fica sob o quadril. Em ambos o poste desce até o chão.
        const pad = sentado
          ? caixa(0.32, 0.07, 0.42, matPlaca, grupoAderecos)
          : caixa(0.32, 0.95, 0.07, matPlaca, seguidor);
        if (!sentado) pad.position.set(0, 0.28, ventral ? 0.15 : -0.15);
        const poste = cilindro(0.03, 1, matPlaca, grupoAderecos);
        dinamicos.push({
          atualizar: () => {
            if (sentado) {
              posMundo(raiz, tmpA);
              pad.position.set(0, tmpA.y - 0.17, tmpA.z - 0.02);
            }
            posMundo(pad, tmpA);
            tmpB.set(tmpA.x, 0, tmpA.z);
            ligar(poste, tmpB, tmpA);
          },
        });
      }
    }
  };

  const preparar: Manequim["preparar"] = (motion, corGrupo) => {
    corDestaque = corGrupo;
    const base = new THREE.Color(COR_CORPO);
    const forte = new THREE.Color(corDestaque);
    const medio = base.clone().lerp(forte, 0.5);
    for (const z of ZONAS_MUSCULARES) {
      const info = zonas.get(z)!;
      const primario = motion.primarios.includes(z);
      const secundario = !primario && motion.secundarios.includes(z);
      info.mats.color.copy(primario ? forte : medio);
      info.mats.emissive.copy(primario ? forte : new THREE.Color("#000000"));
      info.mats.emissiveIntensity = primario ? 0.25 : 0;
      for (const m of info.malhas) m.visible = primario || secundario;
    }
    aderecosAtivos = motion.aderecos;
    montarAderecos(aderecosAtivos);
  };

  const atualizarAderecos = (motion: Motion) => {
    raiz.getWorldPosition(seguidor.position);
    raiz.getWorldQuaternion(seguidor.quaternion);
    for (const d of dinamicos) d.atualizar(motion);
  };

  const v = new THREE.Vector3();
  const aplicar: Manequim["aplicar"] = (p, motion) => {
    raiz.position.set(0, p.raizY, p.raizZ);
    raiz.rotation.x = p.raizPitch * GRAU;
    tronco.rotation.set(p.tronco * GRAU, p.troncoRot * GRAU, p.troncoLat * GRAU);
    pescoco.rotation.x = p.pescoco * GRAU;

    // Em apoio de bruços (flexão, prancha) o pé fica "na ponta", sem compensação de pé plano.
    const pesoPlano = p.raizPitch > 50 ? Math.max(0, 1 - (p.raizPitch - 50) / 25) : 1;
    const compensacao = -p.raizPitch * GRAU;
    for (const [chave, sinal] of [
      ["e", 1],
      ["d", -1],
    ] as const) {
      const l = p[chave];
      const n = lados[chave];
      n.ombro.rotation.set(
        -l.ombroFlex * GRAU,
        -sinal * l.ombroHor * GRAU,
        sinal * l.ombroAbd * GRAU,
      );
      n.cotovelo.rotation.x = -l.cotovelo * GRAU;
      n.quadril.rotation.set(-l.quadrilFlex * GRAU, 0, sinal * l.quadrilAbd * GRAU);
      n.joelho.rotation.x = l.joelho * GRAU;
      const plano =
        motion.pes === "plano"
          ? (compensacao + l.quadrilFlex * GRAU - l.joelho * GRAU) * pesoPlano
          : 0;
      n.pe.rotation.x = plano + l.tornozelo * GRAU;
    }

    grupo.updateMatrixWorld(true);
    if (motion.ancora === "chao") {
      let minimo = Infinity;
      for (const s of sondas) {
        s.no.getWorldPosition(v);
        minimo = Math.min(minimo, v.y - s.raio);
      }
      raiz.position.y += p.salto - minimo;
      grupo.updateMatrixWorld(true);
    }
    atualizarAderecos(motion);
  };

  return {
    grupo,
    nos: { raiz, tronco, pescoco, e: lados.e, d: lados.d },
    preparar,
    aplicar,
    ocultarCorpo() {
      raiz.visible = false;
      chaoSimples.visible = false;
    },
    definirMaos(e, d, eixoAntebraco) {
      maos.e = e;
      maos.d = d;
      if (eixoAntebraco) eixoAnte.copy(eixoAntebraco);
    },
    atualizarAderecos,
    dispose() {
      for (const g of geometrias) g.dispose();
      for (const m of materiais) m.dispose();
    },
  };
}

/** Ponto de mira e altura útil da cena: cenas altas (barras, polias, saltos) precisam de mais espaço. */
export const enquadramento = (motion: Pick<Motion, "alto">) =>
  motion.alto ? { alvoY: 1.08, altura: 2.95 } : { alvoY: 0.88, altura: 2.5 };
