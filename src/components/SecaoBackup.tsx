import { Download, ShieldAlert, ShieldCheck, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { importarBackup, obterDados } from "@/lib/acoes";
import {
  lerBackup,
  mesclarBackup,
  montarBackup,
  nomeArquivoBackup,
  resumoEmTexto,
  type ArquivoBackup,
} from "@/lib/backup";
import { entregarArquivo } from "@/pwa/arquivo";
import { situacaoDoArmazenamento, type SituacaoArmazenamento } from "@/pwa/armazenamento";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const CHAVE_ULTIMO_BACKUP = "colafit:ultimo-backup";

function lerUltimoBackup(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_ULTIMO_BACKUP);
  } catch {
    return null;
  }
}

function formatarDia(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR");
}

/** Exportar e importar os dados em arquivo JSON, com o estado da proteção do armazenamento. */
export function SecaoBackup() {
  const entrada = useRef<HTMLInputElement>(null);
  const [pendente, setPendente] = useState<{ backup: ArquivoBackup; resumo: string } | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [situacao, setSituacao] = useState<SituacaoArmazenamento>("indisponivel");

  useEffect(() => {
    setUltimo(lerUltimoBackup());
    void situacaoDoArmazenamento().then(setSituacao);
  }, []);

  const exportar = async () => {
    const agora = new Date();
    const json = JSON.stringify(montarBackup(obterDados(), agora), null, 2);
    const arquivo = new File([json], nomeArquivoBackup(agora), { type: "application/json" });
    const resultado = await entregarArquivo(arquivo);
    if (resultado === "cancelado") return;
    try {
      window.localStorage.setItem(CHAVE_ULTIMO_BACKUP, agora.toISOString());
    } catch {
      // Sem armazenamento: o backup foi entregue mesmo assim.
    }
    setUltimo(agora.toISOString());
    toast.success(resultado === "baixado" ? "Backup baixado." : "Backup pronto para guardar.");
  };

  const escolherArquivo = async (arquivo: File | undefined) => {
    // Permite escolher o mesmo arquivo de novo depois.
    if (entrada.current) entrada.current.value = "";
    if (!arquivo) return;
    const leitura = lerBackup(await arquivo.text());
    if (!leitura.ok) {
      toast.error(leitura.erro);
      return;
    }
    const { resumo } = mesclarBackup(obterDados(), leitura.backup.dados);
    setPendente({ backup: leitura.backup, resumo: resumoEmTexto(resumo) });
  };

  const confirmarImportacao = async () => {
    if (!pendente) return;
    const resultado = await importarBackup(pendente.backup.dados);
    setPendente(null);
    if (resultado.ok) toast.success("Backup importado.");
    else toast.error(resultado.erro ?? "Não foi possível importar o backup.");
  };

  return (
    <section aria-labelledby="titulo-backup" className="cartao mt-8 space-y-4">
      <div>
        <h2 id="titulo-backup" className="text-2xl font-bold">
          Backup dos dados
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Seus treinos ficam salvos só neste aparelho. Guarde um backup para não perder nada ao
          limpar o navegador ou trocar de celular.
        </p>
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn btn-primario flex-1" onClick={exportar}>
          <Download aria-hidden className="size-4" /> Exportar
        </button>
        <button
          type="button"
          className="btn btn-secundario flex-1"
          onClick={() => entrada.current?.click()}
        >
          <Upload aria-hidden className="size-4" /> Importar
        </button>
        <input
          ref={entrada}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo de backup"
          onChange={(e) => void escolherArquivo(e.target.files?.[0])}
        />
      </div>

      <ul className="space-y-1.5 font-mono text-[11px] text-muted-foreground">
        <li>
          {ultimo && formatarDia(ultimo)
            ? `Último backup: ${formatarDia(ultimo)}`
            : "Você ainda não fez nenhum backup."}
        </li>
        {situacao !== "indisponivel" && (
          <li className="flex items-center gap-1.5">
            {situacao === "protegido" ? (
              <ShieldCheck aria-hidden className="size-3.5 text-primary" />
            ) : (
              <ShieldAlert aria-hidden className="size-3.5" />
            )}
            {situacao === "protegido"
              ? "Armazenamento protegido pelo navegador."
              : "O navegador pode apagar estes dados se faltar espaço. Instale o app e faça backups."}
          </li>
        )}
      </ul>

      <AlertDialog open={pendente !== null} onOpenChange={(aberto) => !aberto && setPendente(null)}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Importar este backup?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendente?.resumo} Nada do que você já tem será apagado; o ciclo semanal passa a ser o
              do backup.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmarImportacao()}>
              Importar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
