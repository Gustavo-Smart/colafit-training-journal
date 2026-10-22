import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { obterDataHojeLocal, validarDataIso } from "@/lib/dominio/datas";
import {
  aplicarModelo,
  formularioDoRegistro,
  formularioVazio,
  type EstadoFormulario,
} from "@/lib/formulario";
import { useDados } from "@/lib/acoes";
import { Cabecalho } from "@/components/ui-colafit";
import { FormularioTreino } from "@/components/FormularioTreino";
import { SecaoModelos } from "@/components/SecaoModelos";
import { SecaoCicloSemanal } from "@/components/SecaoCicloSemanal";
import type { Msg } from "@/components/Mensagem";

interface Busca {
  data?: string;
  copiar?: 1;
  modo?: "treino" | "ciclo";
}

export const Route = createFileRoute("/planejar")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const b: Busca = {};
    const d = s["data"],
      c = s["copiar"],
      m = s["modo"];
    if (typeof d === "string" && validarDataIso(d)) b.data = d;
    if (c === 1 || c === "1") b.copiar = 1;
    if (m === "treino" || m === "ciclo") b.modo = m;
    return b;
  },
  head: () => ({
    meta: [
      { title: "Planejar — Diário de Treino" },
      {
        name: "description",
        content: "Registre treinos, gere sugestões, salve modelos e configure seu ciclo semanal.",
      },
      { property: "og:title", content: "Planejar — Diário de Treino" },
      {
        property: "og:description",
        content: "Treino avulso, modelos reutilizáveis e ciclo semanal em um só lugar.",
      },
    ],
  }),
  component: Planejar,
});

function Planejar() {
  const busca = Route.useSearch();
  const navigate = useNavigate();
  const dados = useDados();
  const [form, setForm] = useState<EstadoFormulario>(() => formularioVazio(""));
  const [editando, setEditando] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const modelosRef = useRef<HTMLDivElement>(null);
  const cicloRef = useRef<HTMLDivElement>(null);

  // Carrega o formulário a partir da URL (?data, ?copiar) assim que os dados locais estiverem prontos.
  // Os registros ficam fora das dependências de propósito: salvar não deve reabrir o formulário.
  useEffect(() => {
    if (!dados.pronto) return;
    const hoje = obterDataHojeLocal();
    const registro = busca.data
      ? dados.registros_treino.find((r) => r.data === busca.data)
      : undefined;
    if (registro) {
      setForm(formularioDoRegistro(registro, busca.copiar === 1, hoje));
      setEditando(busca.copiar ? null : registro.data);
      if (busca.copiar) {
        setMsg({
          tipo: "ok",
          texto:
            "Treino copiado para o formulário — ajuste a data se quiser e clique em Salvar registro.",
        });
      }
    } else {
      setForm(formularioVazio(busca.data ?? hoje));
      setEditando(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados.pronto, busca.data, busca.copiar]);

  // Atalhos do botão (+): rola até a seção pedida. Espera os dados carregarem e o layout assentar,
  // senão a restauração de scroll do roteador devolve a página ao topo.
  useEffect(() => {
    if (!dados.pronto || !busca.modo) return;
    const alvo = busca.modo === "ciclo" ? cicloRef : formRef;
    const t = window.setTimeout(() => alvo.current?.scrollIntoView({ behavior: "smooth" }), 120);
    return () => window.clearTimeout(t);
  }, [busca.modo, dados.pronto]);

  const mudar = (parcial: Partial<EstadoFormulario>) => setForm((f) => ({ ...f, ...parcial }));

  return (
    <>
      <Cabecalho titulo="Planejar" subtitulo="Treino avulso, modelos e ciclo semanal." />
      <div className="space-y-6 px-4">
        <div ref={formRef} className="scroll-mt-4">
          <FormularioTreino
            valor={form}
            onChange={mudar}
            editando={editando}
            modelos={dados.modelos_treino}
            mensagem={msg}
            onMensagem={setMsg}
            onSalvo={() => {
              setForm(formularioVazio(obterDataHojeLocal()));
              setEditando(null);
              if (busca.data || busca.copiar)
                void navigate({ to: "/planejar", search: {}, replace: true });
            }}
            onCancelarEdicao={() => {
              setMsg(null);
              setForm(formularioVazio(obterDataHojeLocal()));
              setEditando(null);
              void navigate({ to: "/planejar", search: {}, replace: true });
            }}
            onIrParaModelos={() => modelosRef.current?.scrollIntoView({ behavior: "smooth" })}
          />
        </div>

        <div ref={modelosRef} className="scroll-mt-4">
          <SecaoModelos
            onUsar={(modelo) => {
              setForm((f) => aplicarModelo(f, modelo));
              setMsg({
                tipo: "ok",
                texto: `Modelo “${modelo.nome}” aplicado — edite se quiser e clique em Salvar registro.`,
              });
              formRef.current?.scrollIntoView({ behavior: "smooth" });
            }}
          />
        </div>

        <div ref={cicloRef} className="scroll-mt-4">
          <SecaoCicloSemanal />
        </div>
      </div>
    </>
  );
}
