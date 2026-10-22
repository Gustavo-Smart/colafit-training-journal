import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { amostrarPose } from "@/lib/motions/pose";
import type { Motion, Vista } from "@/lib/motions/tipos";
import { criarManequim, enquadramento } from "./manequim";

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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setErro(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.className = "block size-full";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x3a4150, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2);
    sol.position.set(-2, 4, 3);
    scene.add(sol);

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
    controles.minPolarAngle = polar;
    controles.maxPolarAngle = polar;
    // Gira só na horizontal; o gesto vertical segue rolando a página (e o drawer).
    canvas.style.touchAction = "pan-y";

    const manequim = criarManequim();
    manequim.preparar(motion, cor);
    scene.add(manequim.grupo);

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

    const desenhar = () => {
      manequim.aplicar(amostrarPose(motion, tempo), motion);
      controles.update();
      renderer.render(scene, camera);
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

    api.current = {
      iniciar: () => {
        anterior = null;
        renderer.setAnimationLoop((agora) => {
          if (anterior !== null) tempo += Math.min((agora - anterior) / 1000, 0.1) * fator;
          anterior = agora;
          desenhar();
        });
      },
      parar: () => {
        renderer.setAnimationLoop(null);
        desenhar();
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
    // O estado inicial (tocando/velocidade) é aplicado pelos efeitos abaixo.

    return () => {
      api.current = null;
      renderer.setAnimationLoop(null);
      observador.disconnect();
      controles.removeEventListener("change", aoMudarVista);
      controles.dispose();
      manequim.dispose();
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
