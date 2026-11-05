import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Aba = "treino" | "modelos" | "ciclo";

const ABAS: { valor: Aba; rotulo: string }[] = [
  { valor: "treino", rotulo: "Treino" },
  { valor: "modelos", rotulo: "Modelos" },
  { valor: "ciclo", rotulo: "Ciclo" },
];

interface Busca {
  data?: string;
  copiar?: 1;
  modo?: Aba;
}

export const Route = createFileRoute("/planejar")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const b: Busca = {};
    const d = s["data"],
      c = s["copiar"],
      m = s["modo"];
    if (typeof d === "string" && validarDataIso(d)) b.data = d;
    if (c === 1 || c === "1") b.copiar = 1;
    if (m === "treino" || m === "modelos" || m === "ciclo") b.modo = m;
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

  // A aba ativa vive na URL (?modo=): o botão (+) e os links de edição abrem direto na aba certa.
  const aba: Aba = busca.modo ?? "treino";
  const irParaAba = (modo: Aba) =>
    void navigate({ to: "/planejar", search: { ...busca, modo }, replace: true });

  // Trocar de aba não preserva a posição de rolagem: cada aba começa do topo.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [aba]);

  const mudar = (parcial: Partial<EstadoFormulario>) => setForm((f) => ({ ...f, ...parcial }));

  return (
    <>
      <Cabecalho
        contexto="Planejamento"
        titulo={editando ? "Ajuste seu treino." : "O próximo passo é seu."}
        data={form.data || undefined}
      />
      <Tabs value={aba} onValueChange={(v) => irParaAba(v as Aba)}>
        <div className="sticky top-0 z-30 bg-background/95 px-5 pb-5 pt-1 backdrop-blur-md sm:px-6">
          <TabsList className="grid h-[3.25rem] w-full grid-cols-3 rounded-[0.85rem] bg-secondary p-1">
            {ABAS.map(({ valor, rotulo }) => (
              <TabsTrigger
                key={valor}
                value={valor}
                className="h-11 rounded-[0.65rem] text-xs data-[state=active]:bg-card data-[state=active]:text-foreground"
              >
                {rotulo}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <main className="pagina-conteudo">
          <TabsContent value="treino" className="mt-2">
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
              onIrParaModelos={() => irParaAba("modelos")}
            />
          </TabsContent>

          <TabsContent value="modelos" className="mt-2">
            <SecaoModelos
              onUsar={(modelo) => {
                setForm((f) => aplicarModelo(f, modelo));
                setMsg({
                  tipo: "ok",
                  texto: `Modelo “${modelo.nome}” aplicado — edite se quiser e clique em Salvar registro.`,
                });
                irParaAba("treino");
              }}
            />
          </TabsContent>

          <TabsContent value="ciclo" className="mt-2">
            <SecaoCicloSemanal />
          </TabsContent>
        </main>
      </Tabs>
    </>
  );
}
