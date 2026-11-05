import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { MOTION_POR_ID } from "@/lib/motions/motions";
import VisualizadorMotion from "./VisualizadorMotion";

const state = vi.hoisted(() => ({
  carregar: vi.fn(),
  aplicar: vi.fn(),
  liberarOriginal: vi.fn(),
  liberarGrupo: vi.fn(),
  falharWebGL: false,
  renderers: [] as {
    loop: ((time: number) => void) | null;
    dispose: ReturnType<typeof vi.fn>;
    forceContextLoss: ReturnType<typeof vi.fn>;
    render: ReturnType<typeof vi.fn>;
  }[],
}));
vi.mock("three", async (importOriginal) => {
  const real = await importOriginal<typeof import("three")>();
  return {
    ...real,
    WebGLRenderer: class {
      domElement = document.createElement("canvas");
      shadowMap = { enabled: false, type: 0 };
      loop: ((time: number) => void) | null = null;
      dispose = vi.fn();
      forceContextLoss = vi.fn();
      render = vi.fn();
      constructor() {
        if (state.falharWebGL) throw new Error("No WebGL");
        state.renderers.push(this);
      }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      setAnimationLoop(loop: ((time: number) => void) | null) {
        this.loop = loop;
      }
    },
  };
});
vi.mock("three/examples/jsm/controls/OrbitControls.js", async () => {
  const real = await vi.importActual<typeof import("three")>("three");
  return {
    OrbitControls: class extends real.EventDispatcher {
      target = new real.Vector3();
      update() {}
      saveState() {}
      dispose() {}
    },
  };
});
vi.mock("./manequim", async () => {
  const real = await vi.importActual<typeof import("three")>("three");
  return {
    criarManequim: () => ({
      grupo: new real.Group(),
      preparar: vi.fn(),
      aplicar: state.aplicar,
      dispose: state.liberarOriginal,
    }),
    enquadramento: () => ({ alvoY: 0.88, altura: 2.5 }),
  };
});
vi.mock("./piloto", () => ({
  PILOTOS: { agachamento: {}, "supino-reto": {}, corrida: {} },
  carregarPiloto: state.carregar,
  liberarGrupo: state.liberarGrupo,
}));
const motion = MOTION_POR_ID.get("agachamento")!;
function novoAtor() {
  return { grupo: new THREE.Group(), duracao: 4, amostrar: vi.fn(), dispose: vi.fn() };
}
beforeEach(() => {
  state.carregar.mockReset();
  state.aplicar.mockClear();
  state.liberarOriginal.mockClear();
  state.liberarGrupo.mockClear();
  state.renderers.length = 0;
  state.falharWebGL = false;
  state.carregar.mockImplementation(() => new Promise(() => {}));
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("reprodução e ciclo de vida do visualizador", () => {
  it("troca para o piloto preservando pausa, velocidade e fase", async () => {
    const ator = novoAtor();
    let concluir!: (value: typeof ator) => void;
    state.carregar.mockImplementation(
      () =>
        new Promise((resolve) => {
          concluir = resolve;
        }),
    );
    render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    const renderer = state.renderers[0]!;
    act(() => {
      renderer.loop?.(0);
      renderer.loop?.(100);
    });
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    fireEvent.click(screen.getByRole("button", { name: "Velocidade lenta (0,5×)" }));
    await act(async () => concluir(ator));
    expect(renderer.loop).toBeNull();
    expect(ator.amostrar).toHaveBeenLastCalledWith((0.1 / motion.duracao) * 4);
    fireEvent.click(screen.getByRole("button", { name: "Reproduzir" }));
    act(() => {
      renderer.loop?.(200);
      renderer.loop?.(300);
    });
    expect(ator.amostrar).toHaveBeenLastCalledWith((0.1 / motion.duracao) * 4 + 0.05);
    expect(state.liberarOriginal).toHaveBeenCalledTimes(1);
  });

  it("mantém o original quando o recurso falha e não busca recursos nos outros exercícios", async () => {
    state.carregar.mockRejectedValue(new Error("HTTP 404"));
    const { rerender } = render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    await waitFor(() =>
      expect(screen.getByRole("img")).toHaveAttribute("data-renderizador", "alternativo"),
    );
    expect(state.aplicar).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Pausar" })).toBeEnabled();
    state.carregar.mockClear();
    rerender(<VisualizadorMotion motion={MOTION_POR_ID.get("rosca-direta")!} cor="#ec4899" />);
    expect(state.carregar).not.toHaveBeenCalled();
    expect(screen.getByRole("img")).toHaveAttribute("data-renderizador", "original");
  });

  it("começa estático com movimento reduzido, mas permite reprodução explícita", async () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const ator = novoAtor();
    state.carregar.mockResolvedValue(ator);
    render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    await waitFor(() => expect(ator.amostrar).toHaveBeenCalledWith(2));
    expect(state.renderers[0]!.loop).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reproduzir" }));
    expect(state.renderers[0]!.loop).not.toBeNull();
  });

  it("suspende em segundo plano e retoma sem avançar o tempo oculto", async () => {
    const ator = novoAtor();
    state.carregar.mockResolvedValue(ator);
    render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    await waitFor(() => expect(ator.amostrar).toHaveBeenCalled());
    const renderer = state.renderers[0]!;
    act(() => {
      renderer.loop?.(100);
      renderer.loop?.(200);
    });
    const tempo = ator.amostrar.mock.lastCall![0];
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    expect(renderer.loop).toBeNull();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    fireEvent(document, new Event("visibilitychange"));
    act(() => renderer.loop?.(10_000));
    expect(ator.amostrar).toHaveBeenLastCalledWith(tempo);
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    fireEvent(document, new Event("visibilitychange"));
    expect(renderer.loop).toBeNull();
  });

  it("descarta carregamento concluído depois de fechar sem recriar canvas", async () => {
    const ator = novoAtor();
    let concluir!: (value: typeof ator) => void;
    state.carregar.mockImplementation(
      () =>
        new Promise((resolve) => {
          concluir = resolve;
        }),
    );
    const { unmount } = render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    unmount();
    await act(async () => concluir(ator));
    expect(ator.dispose).toHaveBeenCalledTimes(1);
    expect(ator.amostrar).not.toHaveBeenCalled();
    expect(document.querySelectorAll("canvas")).toHaveLength(0);
    expect(state.renderers[0]!.dispose).toHaveBeenCalledTimes(1);
    expect(state.renderers[0]!.forceContextLoss).toHaveBeenCalledTimes(1);
  });

  it("reabre sem acumular cenas e reinicia a vista sem reiniciar o movimento", async () => {
    for (let i = 0; i < 3; i++) {
      const ator = novoAtor();
      state.carregar.mockResolvedValue(ator);
      const { unmount } = render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
      await waitFor(() => expect(ator.amostrar).toHaveBeenCalled());
      expect(document.querySelectorAll("canvas")).toHaveLength(1);
      const renderer = state.renderers.at(-1)!;
      act(() => {
        renderer.loop?.(0);
        renderer.loop?.(100);
      });
      const tempo = ator.amostrar.mock.lastCall![0];
      fireEvent.click(screen.getByRole("button", { name: "Vista" }));
      expect(ator.amostrar).toHaveBeenLastCalledWith(tempo);
      unmount();
      expect(renderer.loop).toBeNull();
      expect(ator.dispose).toHaveBeenCalledTimes(1);
      expect(document.querySelectorAll("canvas")).toHaveLength(0);
    }
  });

  it("apresenta a orientação existente quando WebGL está indisponível", () => {
    state.falharWebGL = true;
    render(<VisualizadorMotion motion={motion} cor="#f59e0b" />);
    expect(screen.getByText(/Seu dispositivo não conseguiu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pausar" })).toBeDisabled();
    expect(state.carregar).not.toHaveBeenCalled();
  });
});
