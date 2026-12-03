// Entrega um arquivo gerado no app ao usuário: folha de compartilhamento no celular
// (único jeito confiável no iOS, inclusive no app instalado) ou download no computador.

/** Telas de toque (pointer: coarse) preferem compartilhar; mouse, baixar. */
function preferirCompartilhar(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export type ResultadoEntrega = "compartilhado" | "baixado" | "cancelado";

export async function entregarArquivo(arquivo: File): Promise<ResultadoEntrega> {
  if (preferirCompartilhar() && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name });
      return "compartilhado";
    } catch (erro) {
      // Fechar a folha de compartilhamento não é erro; qualquer outra falha cai no download.
      if (erro instanceof DOMException && erro.name === "AbortError") return "cancelado";
    }
  }

  const url = URL.createObjectURL(arquivo);
  const ancora = document.createElement("a");
  ancora.href = url;
  ancora.download = arquivo.name;
  document.body.appendChild(ancora);
  ancora.click();
  ancora.remove();
  // O download já começou; liberar o objeto logo depois evita vazamento de memória.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "baixado";
}
