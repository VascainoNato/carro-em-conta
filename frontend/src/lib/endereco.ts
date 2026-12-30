/** Muda só estes valores do endereço, sem sair da página. Null tira. "voltar" deixa desfazer com o botão do browser. */
export function mudarNoEndereco(valores: Record<string, string | null>, voltar = false) {
  const url = new URL(window.location.href);
  for (const [nome, valor] of Object.entries(valores)) if (valor === null) url.searchParams.delete(nome); else url.searchParams.set(nome, valor);
  window.history[voltar ? "pushState" : "replaceState"](null, "", `${url.pathname}${url.search}${url.hash}`);
}
