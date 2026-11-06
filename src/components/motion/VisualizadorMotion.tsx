import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { amostrarPose } from "@/lib/motions/pose";
import type { Motion, Vista } from "@/lib/motions/tipos";
import { carregarAtleta } from "./atleta";
import { criarManequim, enquadramento } from "./manequim";
import { carregarPiloto, liberarGrupo, PILOTOS, type AtorMotion } from "./piloto";

interface Props {
  motion: Motion;
  /** Cor (hex) do grupo muscular, usada no realce dos músculos. */
  cor: string;
}

type Velocidade = 0.5 | 1;

const FOV = 32;
const LARGURA_UTIL = 2.5;
const AZIMUTE_POR_VISTA: Record<Vista, number> = { frontal: 0, diagonal: 38, lateral: 90 };
const POLAR = 83;
// A vista pode ser girada em qualquer direção; o ângulo vertical fica entre "de cima" e "rente ao chão".
const POLAR_MIN = 28;
const POLAR_MAX = 100;

const prefereMovimentoReduzido = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Api {
  iniciar: () => void;
  parar: () => void;
  definirVelocidade: (v: Velocidade) => void;
  resetarVista: () => void;
}

/**
 * Cena three.js do manequim. É carregada sob demanda (React.lazy) e só roda no cliente:
 * o gesto horizontal gira a vista; a vertical continua rolando a página.
 */
export default function VisualizadorMotion({ motion, cor }: Props) {
  const quadro = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [erro, setErro] = useState(false);
  const [reduzido] = useState(prefereMovimentoReduzido);
  const [tocando, setTocando] = useState(!reduzido);
  const [velocidade, setVelocidade] = useState<Velocidade>(1);

  useEffect(() => {
    const el = quadro.current;
    if (!el) return;
    let cancelado = false;
    el.dataset["renderizador"] = "original";

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setErro(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const canvas = renderer.domElement;
    canvas.className = "block size-full";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    // Todo exercício usa o atleta: os pilotos com clipes prontos, os demais com a pose do manequim.
    const piloto = true;
    scene.add(new THREE.HemisphereLight(0xe5efff, 0x303747, piloto ? 1.8 : 1.6));
    const sol = new THREE.DirectionalLight(0xfff4e8, 2.2);
    sol.position.set(-2, 4, 3);
    scene.add(sol);
    const cenario = new THREE.Group();
    if (piloto) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sol.castShadow = true;
      sol.shadow.mapSize.set(1024, 1024);
      sol.shadow.camera.left = sol.shadow.camera.bottom = -1.6;
      sol.shadow.camera.right = sol.shadow.camera.top = 1.6;
      sol.shadow.camera.near = 0.5;
      sol.shadow.camera.far = 8;
      sol.shadow.normalBias = 0.015;
      const preenchimento = new THREE.DirectionalLight(0xc3d9ff, 0.9);
      preenchimento.position.set(3, 2, 1);
      const contorno = new THREE.DirectionalLight(0xe4edff, 1.7);
      contorno.position.set(1, 3, -3);
      scene.add(preenchimento, contorno);
      const chao = new THREE.Mesh(
        new THREE.CircleGeometry(1.35, 64),
        new THREE.MeshStandardMaterial({ color: "#252c36", roughness: 1 }),
      );
      chao.rotation.x = -Math.PI / 2;
      chao.position.y = -0.006;
      chao.receiveShadow = true;
      cenario.add(chao);
      cenario.visible = false;
      scene.add(cenario);
    }

    const enq = enquadramento(motion);
    const alvo = new THREE.Vector3(0, enq.alvoY, 0);
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 30);
    const polar = (POLAR * Math.PI) / 180;
    const azimute = (AZIMUTE_POR_VISTA[motion.vista] * Math.PI) / 180;
    // Câmera em −x para que o manequim (que olha para +z) fique voltado para a direita na vista lateral.
    const direcao = new THREE.Vector3(
      -Math.sin(polar) * Math.sin(azimute),
      Math.cos(polar),
      Math.sin(polar) * Math.cos(azimute),
    );

    const controles = new OrbitControls(camera, canvas);
    controles.target.copy(alvo);
    controles.enablePan = false;
    controles.enableZoom = false;
    controles.enableDamping = true;
    controles.dampingFactor = 0.12;
    controles.minPolarAngle = (POLAR_MIN * Math.PI) / 180;
    controles.maxPolarAngle = (POLAR_MAX * Math.PI) / 180;
    controles.rotateSpeed = 0.9;
    // Todo gesto sobre a cena gira a vista (com "pan-y" o navegador tomava gestos diagonais para
    // rolagem e cancelava o giro no celular). A página rola pelas áreas fora da cena.
    canvas.style.touchAction = "none";

    const manequim = criarManequim();
    manequim.preparar(motion, cor);
    scene.add(manequim.grupo);
    let ator: AtorMotion = {
      grupo: manequim.grupo,
      duracao: motion.duracao,
      amostrar: (tempo) => manequim.aplicar(amostrarPose(motion, tempo), motion),
      dispose: () => manequim.dispose(),
    };

    const ajustar = () => {
      const largura = Math.max(el.clientWidth, 1);
      const altura = Math.max(el.clientHeight, 1);
      renderer.setSize(largura, altura, false);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
      const meia = Math.tan((FOV * Math.PI) / 360);
      const distancia = Math.max(enq.altura, LARGURA_UTIL / camera.aspect) / (2 * meia);
      const atual = camera.position.clone().sub(alvo);
      if (atual.lengthSq() < 1e-6) atual.copy(direcao);
      camera.position.copy(alvo).addScaledVector(atual.normalize(), distancia);
      controles.update();
    };

    let tempo = reduzido ? motion.duracao * 0.5 : 0;
    let fator: Velocidade = 1;
    let anterior: number | null = null;
    let desejaTocar = false;
    let desenhando = false;

    const desenhar = () => {
      if (cancelado || desenhando) return;
      desenhando = true;
      ator.amostrar(tempo);
      controles.update();
      renderer.render(scene, camera);
      desenhando = false;
    };

    camera.position.copy(alvo).addScaledVector(direcao, 5);
    ajustar();
    controles.saveState();
    desenhar();

    const observador = new ResizeObserver(() => {
      ajustar();
      desenhar();
    });
    observador.observe(el);
    const aoMudarVista = () => desenhar();
    controles.addEventListener("change", aoMudarVista);

    const sincronizarLoop = () => {
      anterior = null;
      if (!desejaTocar || document.hidden) {
        renderer.setAnimationLoop(null);
        desenhar();
        return;
      }
      renderer.setAnimationLoop((agora) => {
        if (anterior !== null) tempo += Math.min((agora - anterior) / 1000, 0.1) * fator;
        anterior = agora;
        desenhar();
      });
    };
    document.addEventListener("visibilitychange", sincronizarLoop);

    api.current = {
      iniciar: () => {
        desejaTocar = true;
        sincronizarLoop();
      },
      parar: () => {
        desejaTocar = false;
        sincronizarLoop();
      },
      definirVelocidade: (v) => {
        fator = v;
      },
      resetarVista: () => {
        camera.position.copy(alvo).addScaledVector(direcao, 5);
        controles.target.copy(alvo);
        ajustar();
        desenhar();
      },
    };
    if (piloto) {
      const carregar = PILOTOS[motion.id] ? carregarPiloto : carregarAtleta;
      void carregar(motion, cor)
        .then((novo) => {
          if (cancelado) {
            novo.dispose();
            return;
          }
          // Preserve repetition phase even if the user paused or slowed down while loading.
          tempo = (tempo / ator.duracao) * novo.duracao;
          scene.remove(ator.grupo);
          ator.dispose();
          ator = novo;
          scene.add(ator.grupo);
          cenario.visible = true;
          el.dataset["renderizador"] = PILOTOS[motion.id] ? "piloto" : "atleta";
          desenhar();
        })
        .catch(() => {
          if (!cancelado) el.dataset["renderizador"] = "alternativo";
        });
    }
    // O estado inicial (tocando/velocidade) é aplicado pelos efeitos abaixo.

    return () => {
      cancelado = true;
      api.current = null;
      renderer.setAnimationLoop(null);
      document.removeEventListener("visibilitychange", sincronizarLoop);
      observador.disconnect();
      controles.removeEventListener("change", aoMudarVista);
      controles.dispose();
      ator.dispose();
      liberarGrupo(cenario);
      sol.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [motion, cor, reduzido]);

  useEffect(() => {
    const a = api.current;
    if (!a) return;
    if (tocando) a.iniciar();
    else a.parar();
  }, [tocando, motion, cor, erro]);

  useEffect(() => {
    api.current?.definirVelocidade(velocidade);
  }, [velocidade, motion, cor]);

  return (
    <div className="space-y-3" data-vaul-no-drag>
      <div className="relative aspect-square max-h-[46dvh] w-full overflow-hidden rounded-xl border bg-card">
        <div
          ref={quadro}
          className="absolute inset-0"
          role="img"
          aria-label={`Animação 3D: ${motion.rotulo}`}
        />
        {erro && (
          <p className="mensagem-erro absolute inset-x-3 top-1/2 -translate-y-1/2 text-center">
            Seu dispositivo não conseguiu abrir a animação 3D. Veja as dicas abaixo.
          </p>
        )}
        <p className="pointer-events-none absolute bottom-2 left-3 text-[11px] uppercase tracking-wider text-muted-foreground">
          Arraste para girar
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-sm btn-secundario"
          aria-pressed={tocando}
          onClick={() => setTocando((t) => !t)}
          disabled={erro}
        >
          {tocando ? <Pause className="size-4" /> : <Play className="size-4" />}
          {tocando ? "Pausar" : "Reproduzir"}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-secundario font-mono"
          aria-pressed={velocidade === 0.5}
          aria-label="Velocidade lenta (0,5×)"
          onClick={() => setVelocidade((v) => (v === 1 ? 0.5 : 1))}
          disabled={erro}
        >
          {velocidade === 0.5 ? "0,5×" : "1×"}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-fantasma ml-auto"
          onClick={() => api.current?.resetarVista()}
          disabled={erro}
        >
          <RotateCcw className="size-4" /> Vista
        </button>
      </div>
    </div>
  );
}
