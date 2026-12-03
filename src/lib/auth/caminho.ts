// Destino pós-login vindo da URL (?redirecionar=...). Só caminhos internos são aceitos,
// senão alguém poderia montar um link que, após o login, leva o usuário a outro site.

const ROTAS_DE_AUTENTICACAO = ["/entrar", "/recuperar", "/redefinir"];

export function ehRotaDeAutenticacao(caminho: string): boolean {
  return ROTAS_DE_AUTENTICACAO.some((r) => caminho === r || caminho.startsWith(`${r}?`));
}

/** Quebras de linha e outros caracteres de controle poderiam forjar cabeçalhos ou confundir o roteador. */
function temCaractereDeControle(texto: string): boolean {
  for (const letra of texto) {
    const codigo = letra.charCodeAt(0);
    if (codigo <= 0x1f || codigo === 0x7f) return true;
  }
  return false;
}

export function caminhoInterno(valor: unknown, padrao = "/"): string {
  if (typeof valor !== "string" || valor.length > 500) return padrao;
  // Uma barra só: "//site.com" e "/\site.com" são interpretados como outro domínio.
  if (!valor.startsWith("/") || valor.startsWith("//") || valor.startsWith("/\\")) return padrao;
  if (temCaractereDeControle(valor)) return padrao;
  return ehRotaDeAutenticacao(valor) ? padrao : valor;
}
