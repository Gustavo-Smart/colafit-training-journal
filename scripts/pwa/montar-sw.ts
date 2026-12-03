/** Preenche os marcadores do template do service worker. Separado do plugin para ser testável. */
export function montarServiceWorker(
  modelo: string,
  versao: string,
  precache: string[],
  rotas: string[],
): string {
  return modelo
    .replace("__VERSAO__", versao)
    .replace("__PRECACHE__", JSON.stringify(precache, null, 2))
    .replace("__ROTAS__", JSON.stringify(rotas));
}
