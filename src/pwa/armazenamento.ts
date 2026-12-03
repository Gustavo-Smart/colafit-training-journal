// Pede ao navegador que NÃO apague os dados do app (localStorage) quando faltar espaço
// ou por inatividade. É a primeira linha de defesa; o backup em arquivo é a segunda.

export type SituacaoArmazenamento = "protegido" | "nao-protegido" | "indisponivel";

function api(): StorageManager | null {
  if (typeof navigator === "undefined" || !navigator.storage) return null;
  return navigator.storage;
}

/** Consulta se o armazenamento já é persistente, sem pedir nada ao usuário. */
export async function situacaoDoArmazenamento(): Promise<SituacaoArmazenamento> {
  const storage = api();
  if (!storage?.persisted) return "indisponivel";
  try {
    return (await storage.persisted()) ? "protegido" : "nao-protegido";
  } catch {
    return "indisponivel";
  }
}

/**
 * Pede armazenamento persistente. O Chrome decide sozinho (app instalado, favorito ou uso
 * frequente); o Safari concede a apps adicionados à Tela de Início. Nunca lança erro.
 */
export async function pedirArmazenamentoPersistente(): Promise<SituacaoArmazenamento> {
  const storage = api();
  if (!storage?.persist) return "indisponivel";
  try {
    if (await storage.persisted?.()) return "protegido";
    return (await storage.persist()) ? "protegido" : "nao-protegido";
  } catch {
    return "indisponivel";
  }
}
