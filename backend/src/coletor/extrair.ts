import { isTag, isText, type AnyNode, type Element, type ParentNode } from 'domhandler';
import { findAll, textContent } from 'domutils';
import { parse } from 'parse5';
import { adapter } from 'parse5-htmlparser2-tree-adapter';
import type { AnuncioLido } from '../types/anuncio.types.ts';

const NUM = String.raw`(?<![\d.,/])(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d+)`;
const inteiro = (s: string) => Number(s.replace(/\D/g, ''));

/** Lê preço, km e ano do texto de um cartão. O título sai antes, para "Peugeot 2008" não virar ano. */
export function lerTexto(texto: string, titulo = '') {
  let t = titulo ? texto.split(titulo).join(' | ') : texto;
  const precos = [...t.matchAll(new RegExp(NUM + String.raw`(?:,\d{1,2})?[\s|]*(?:€|EUR)(?!\s*(?:\/|por)\s*m[êe]s)`, 'gi'))];
  const preco = precos.map(m => inteiro(m[1]!)).find(v => v >= 300 && v < 5_000_000) ?? null;
  const km = [...t.matchAll(new RegExp(NUM + String.raw`[\s|]*km(?![\/a-z])`, 'gi'))].map(m => inteiro(m[1]!)).find(v => v < 2_000_000) ?? null;
  t = t.replace(new RegExp(NUM + String.raw`(?:,\d{1,2})?[\s|]*(?:€|EUR|km|cm|cc|cv)`, 'gi'), ' | ');
  const ano = t.match(/(?<!\d)(19[5-9]\d|20[0-3]\d)(?!\d)/)?.[1];
  const s = t.toLowerCase();
  const combustivel = /h[ií]brido/.test(s) ? 'hibrido' : /el[eé]trico/.test(s) ? 'eletrico' : /diesel|gas[oó]leo/.test(s) ? 'diesel'
    : /\bgpl\b/.test(s) ? 'gpl' : /gasolina/.test(s) ? 'gasolina' : null;
  const caixa = /autom[aá]tic/.test(s) ? 'automatica' : /manual/.test(s) ? 'manual' : null;
  return { preco, km, ano: ano ? Number(ano) : null, combustivel, caixa };
}

const IGNORAR = new Set(['script', 'style', 'noscript', 'svg']);
const TOPO = new Set(['body', 'html', 'main']);
const TITULOS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const limparEspacos = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Textos visíveis, pela ordem em que aparecem na página. */
function textos(no: AnyNode): string[] {
  if (isText(no)) return no.data.trim() ? [limparEspacos(no.data)] : [];
  if (isTag(no) && IGNORAR.has(no.name)) return [];
  return 'children' in no ? no.children.flatMap(textos) : [];
}

/**
 * Encontra os anúncios pelo formato do link, não por classes CSS, que mudam muitas vezes.
 * De cada link sobe até ao maior bloco que ainda só fala desse anúncio.
 */
export function extrairListagem(html: string, base: string, link: RegExp): AnuncioLido[] {
  const documento = parse(html, { treeAdapter: adapter });
  const idDe = (e: Element) => e.attribs.href?.match(link)?.[1];
  const links = findAll(e => e.name === 'a' && idDe(e) !== undefined, documento.children);

  // Que anúncios são falados dentro de cada bloco da página.
  const idsPorBloco = new Map<ParentNode, Set<string>>();
  for (const a of links)
    for (let no: ParentNode | null = a; no; no = no.parent)
      idsPorBloco.set(no, (idsPorBloco.get(no) ?? new Set()).add(idDe(a)!));

  const vistos = new Map<string, AnuncioLido>();
  for (const a of links) {
    const id = idDe(a)!;
    if (vistos.has(id)) continue;
    let bloco: Element = a;
    for (let pai = a.parent; pai && isTag(pai) && !TOPO.has(pai.name) && idsPorBloco.get(pai)!.size === 1; pai = pai.parent) bloco = pai;

    const url = new URL(a.attribs.href!, base);
    url.search = ''; url.hash = '';
    const slug = decodeURIComponent(url.pathname.split('/').findLast(p => p.includes('-')) ?? '').replace(/-ID\w+\.html$/, '').replace(/-/g, ' ');
    const cabecalho = findAll(e => TITULOS.has(e.name), [bloco])[0];
    const titulo = [cabecalho && textContent(cabecalho), a.attribs.title]
      .map(x => x && limparEspacos(x)).find(x => x && x.length > 3) || slug;
    const { preco, ...resto } = lerTexto(textos(bloco).join(' | '), titulo);
    if (preco) vistos.set(id, { idExterno: id, url: url.href, titulo, preco, ...resto });
  }
  return [...vistos.values()];
}
