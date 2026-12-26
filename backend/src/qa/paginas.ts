import type { CarroFicticio, Site } from './gerador.ts';

export const POR_PAGINA = 40;
const milhares = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
const slug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

const LINK: Record<Site, (c: CarroFicticio) => string> = {
  standvirtual: c => `/standvirtual/carros/anuncio/${slug(c.titulo)}-ID${c.id}.html`,
  piscapisca: c => `/piscapisca/carros/usados/${slug(c.titulo)}/${c.id}`,
  olx: c => `/olx/d/anuncio/${slug(c.titulo)}-ID${c.id}.html`,
};

function cartao(c: CarroFicticio) {
  const l = LINK[c.site](c);
  return `<article><a href="${l}"><img alt=""></a><h2><a href="${l}">${c.titulo}</a></h2><ul><li>${c.ano}</li><li>${milhares(c.km)} km</li><li>${c.combustivel}</li><li>${c.caixa}</li></ul><p><b>${milhares(c.preco)}</b> €</p></article>`;
}

const pagina = (corpo: string) => `<!doctype html><html lang="pt"><meta charset="utf-8"><title>Dados fictícios</title><body><p>Página de teste. Todos os carros são inventados.</p><main>${corpo}</main></body></html>`;

export function paginaListagem(carros: CarroFicticio[], n: number) {
  return pagina(`<div>${carros.slice((n - 1) * POR_PAGINA, n * POR_PAGINA).map(cartao).join('')}</div>`);
}
export const paginaAnuncio = () => pagina('<h1>Anúncio fictício</h1><p>Este carro não existe. Serve só para testar a ligação "ver origem".</p>');
