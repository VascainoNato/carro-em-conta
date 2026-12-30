import { limpar, MARCAS } from '../config/marcas.ts';
import { separarVersao } from '../config/versoes.ts';
import type { AnuncioGravado, CarroDoAnuncio, LinkLido } from '../types/anuncioColado.types.ts';
import type { HistoriaAnuncio, MarcaCatalogo } from '../types/avaliacao.types.ts';
import { nomeOrigem } from './mercado.hook.ts';
import { lerPesquisa } from './pesquisa.hook.ts';

/** Lê um anúncio que alguém colou: o link e, se for preciso, o título ou o texto. Nada disto abre a página do anúncio nem guarda o texto. */

/** Quem partilha a partir de uma aplicação cola uma frase com o link lá dentro. */
const LINK = /https?:\/\/[^\s<>"']+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>"']+/i;
/** Partes do endereço que não descrevem o carro. */
const SOBRA = /\b(?:anuncios?|annonce|annunci|inserat|listings?|viaturas?|veiculos?|carros?|cars?|voitures|usados?|novos?|seminovos?|ocasiao|html?|pt|en|fr|view|for sale)\b/g;
const CODIGO = /^(?:x|\d+|[0-9a-f]{8,}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

export function lerLink(colado: string): LinkLido | null {
  const achado = colado.match(LINK)?.[0].replace(/[),.;!]+$/, ''), completo = achado && (/^https?:/i.test(achado) ? achado : `https://${achado}`);
  if (!completo || !URL.canParse(completo)) return null;
  const u = new URL(completo);
  if (!u.hostname.includes('.') || u.pathname === '/' || u.username || u.password) return null;
  const partes = u.pathname.split('/').map(p => { try { return decodeURIComponent(p); } catch { return ''; } }).map(p => p.replace(/\.html?$/i, '').replace(/-ID\w+$/, '').replace(/-\d{5,}$/, '')).filter(p => p && !CODIGO.test(p));
  // "1-5-dci" é a cilindrada: num link não cabe o ponto.
  const texto = limpar(partes.join(' ')).replace(SOBRA, ' ').replace(/\b(\d) (\d) (?=[a-z])/g, '$1.$2 ').replace(/\s+/g, ' ').trim();
  return { url: `${u.origin}${u.pathname}`, site: u.hostname.replace(/^(?:www|m)\./, ''), texto };
}

const NUMERO = String.raw`(\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)`, valorDe = (t: string) => Number(t.replace(/\D/g, ''));
/** Um preço abaixo disto é uma prestação ou uma despesa. */
const PRECO_MINIMO = 300;
const PRECOS = new RegExp(String.raw`(?:€|\beur(?:os?)?\b) ?${NUMERO}(?!\d)|(?<![\d.,])${NUMERO}(?:,\d{1,2})? ?(?:€|eur(?:os?)?\b)(?! ?(?:\/|por|ao) ?m[eê]s)`, 'gi');
const lerPrecos = (t: string) => [...t.matchAll(PRECOS)].map(m => valorDe(m[1] ?? m[2]!)).filter(p => p >= PRECO_MINIMO && p <= 5_000_000);

/** Primeiro o que vem com a etiqueta, "Quilómetros: 85.000", e só depois o que está solto no texto. */
function lerKm(t: string): number | null {
  const com = t.match(/\b(?:quilometros|quilometragem|kms?)[ \n](\d{1,3}(?:[ .]\d{3})+|\d{3,7})\b/)?.[1];
  // "100 km" é o consumo e "180 km h" a velocidade.
  const soltos = [...t.matchAll(/(?<![\d.])(\d{1,3}(?:[ .]\d{3})+|\d+)( mil)? ?(?:kms?|quilometros)\b(?! h\b| \d)/g)].map(m => valorDe(m[1]!) * (m[2] ? 1000 : 1));
  return [...(com ? [valorDe(com)] : []), ...soltos].find(n => n >= 500 && n <= 2_000_000) ?? null;
}
function lerAno(t: string, esteAno: number): number | null {
  const anos = [t.match(/\b(?:ano|registo|matricula)(?: d[eoa])?(?: \w+){0,3}?[ \n]((?:19|20)\d\d)\b/)?.[1], ...[...t.matchAll(/(?<![\d.])((?:19[5-9]|20[0-4])\d)(?![\d.]|\d)/g)].map(m => m[1])];
  return anos.map(Number).find(a => a >= 1950 && a <= esteAno + 1) ?? null;
}
const primeiro = <T>(t: string, lista: [RegExp, T][]) => lista.find(([r]) => r.test(t))?.[1] ?? null;
const GASOLEO = /\b(?:tdi|dci|hdi|bluehdi|cdti|crdi|tdci|jtd|multijet|cdi|ecoblue)\b/, GASOLINA = /\b(?:tsi|tfsi|tce|puretech|ecoboost|gdi|t gdi|mpi|vti|thp)\b/;

/** As partes de um carro à venda. Cada linha fica à parte, para um número não se juntar ao da linha seguinte. O título é a primeira: o resto pode falar de outras coisas, como "vidros elétricos". */
export function lerTextoAnuncio(texto: string, esteAno: number): Omit<CarroDoAnuncio, 'marca' | 'modelo'> & { titulo: string; tudo: string } {
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean), titulo = limpar(linhas[0] ?? ''), t = texto.replace(PRECOS, ' ').split(/\r?\n/).map(limpar).filter(Boolean).join('\n'), noTitulo = lerPesquisa(linhas[0] ?? '');
  const combustivel = lerPesquisa(t.match(/\bcombustivel[ \n](?:\w+ ?){1,2}/)?.[0] ?? '').combustivel ?? noTitulo.combustivel
    ?? primeiro(titulo, [[GASOLEO, 'diesel'], [GASOLINA, 'gasolina']]) ?? primeiro(t, [[/\b(?:diesel|gasoleo)\b/, 'diesel'], [/\bgasolina\b/, 'gasolina'], [/\bgpl\b/, 'gpl']]);
  const caixa = lerPesquisa(t.match(/\bcaixa(?: de velocidades)?[ \n](?:manual|automatica)\b|\btransmissao[ \n](?:manual|automatica)\b/)?.[0] ?? '').caixa ?? noTitulo.caixa;
  // Os km saem antes de se procurar o ano: "2015 km" não é um ano.
  return { titulo, tudo: t, ano: lerAno(t.replace(/(?<![\d.])(?:\d{1,3}(?:[ .]\d{3})+|\d+)(?: mil)? ?(?:kms?|quilometros)\b(?! \d)/g, ' '), esteAno), km: lerKm(t), combustivel, caixa, preco: lerPrecos(texto)[0] ?? null };
}

interface Nome { marca: string; modelo: string; escrito: string; anuncios: number }
/** Como cada modelo da lista do site pode vir escrito: "serie 3 320d" também é "320d". */
const nomesDe = ({ marca, modelos }: MarcaCatalogo): Nome[] => modelos.flatMap(({ modelo, anuncios }) => {
  const { modelo: familia, variante } = separarVersao(modelo), escritos = [modelo, ...(variante && familia.startsWith('serie') ? [variante, ...(familia.endsWith('touring') ? [`${variante} touring`] : [])] : [])];
  return escritos.map(e => ({ marca, modelo, escrito: limpar(e), anuncios }));
});
/** As marcas que juntam letra e número: "320 d" é "320d", "C220 CDI" é "classe c 220 d". */
function acertar(marca: string, t: string, combustivel: string | null): string {
  if (marca === 'BMW') {
    const versoes = t.replace(/\b([1-8]) series?\b/g, 'serie $1').replace(/\b(m?[1-8]\d\d) ([die])\b/g, '$1$2').replace(/\b([1-8]\d\d)\b(?! ?(?:cv|hp|kms?)\b)/, combustivel === 'diesel' ? '$1d' : '$1');
    // "320" sem letra só diz a série.
    return (/\btouring\b/.test(t) ? versoes.replace(/\b(m?[1-8]\d\d[die])\b(?! touring)/g, '$1 touring') : versoes).replace(/\bserie ([1-8]) (?:touring )?(?=m?[1-8]\d\d[die]\b)/g, '').replace(/\b([1-8])\d\d(?:tds|td|is|ti|cd|ci)?\b/, 'serie $1');
  }
  if (marca !== 'Mercedes-Benz') return t;
  return t.replace(/\b(?:classe )?([abcev]) ?(\d{3}) ?(cdi|de|d|e)?\b/g, (_, l, n, c) => `classe ${l} ${n}${c ? ` ${c === 'cdi' ? 'd' : c}` : combustivel === 'diesel' ? ' d' : ''}`);
}
/** Quantas palavras depois da marca ainda podem ser o modelo. */
const PALAVRAS_ATE_AO_MODELO = 4;
const onde = (t: string, p: string) => ` ${t.replaceAll('\n', ' ')} `.indexOf(` ${p} `);
/** O que vem primeiro no texto ganha; no mesmo sítio, o nome mais comprido: "megane sport tourer" e não "megane". */
function melhor(t: string, nomes: Nome[]): Nome | null {
  const achados = nomes.flatMap(n => { const i = onde(t, n.escrito); return i < 0 || t.slice(0, i).split(/[ \n]/).length > PALAVRAS_ATE_AO_MODELO ? [] : [{ ...n, i }]; });
  return achados.sort((a, b) => a.i - b.i || b.escrito.length - a.escrito.length || b.anuncios - a.anuncios)[0] ?? null;
}

/** Que carro é, entre os que o site conhece. Sem a marca escrita, só um modelo que não se confunda com outra coisa. */
export function identificarCarro({ titulo, tudo, combustivel }: { titulo: string; tudo: string; combustivel: string | null }, catalogo: MarcaCatalogo[]): { marca: string | null; modelo: string | null; /** O texto sem o modelo, para "2008" não passar por ano. */ resto: string } {
  const marcas = [...Object.entries(MARCAS), ...catalogo.map(c => [limpar(c.marca), c.marca] as const)];
  for (const t of [titulo, tudo]) {
    const m = marcas.map(([escrita, nome]) => ({ escrita, nome, i: onde(t, escrita) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i || b.escrita.length - a.escrita.length)[0];
    if (!m) continue;
    const doCatalogo = catalogo.find(c => c.marca === m.nome), depois = acertar(m.nome, t.slice(m.i + m.escrita.length).replace(m.nome === 'Mercedes-Benz' ? /^ benz\b/ : /^$/, '').trim(), combustivel);
    const n = doCatalogo ? melhor(depois, nomesDe(doCatalogo)) : null;
    // No resto do texto, uma marca sem modelo pode ser a do rádio ou a da oficina.
    if (n || t === titulo) return { marca: m.nome, modelo: n?.modelo ?? null, resto: n ? tudo.replace(n.escrito, ' ') : tudo };
  }
  const n = melhor(titulo, catalogo.flatMap(nomesDe).filter(x => x.escrito.length > 2 && !/^\d+$/.test(x.escrito)));
  return { marca: n?.marca ?? null, modelo: n?.modelo ?? null, resto: n ? tudo.replace(n.escrito, ' ') : tudo };
}

/** Lê tudo de uma vez. O texto da pessoa vale mais do que o link, que só completa o que faltar. */
export function lerAnuncioColado(link: LinkLido, texto: string, catalogo: MarcaCatalogo[], esteAno: number): CarroDoAnuncio {
  const [a, b] = [texto, link.texto].map(t => {
    const lido = lerTextoAnuncio(t, esteAno), { marca, modelo, resto } = identificarCarro(lido, catalogo), { km, combustivel, caixa, preco } = lido;
    return { marca, modelo, km, combustivel, caixa, preco, ano: resto === lido.tudo ? lido.ano : lerTextoAnuncio(resto, esteAno).ano };
  }) as [CarroDoAnuncio, CarroDoAnuncio];
  // A marca e o modelo vêm sempre do mesmo sítio, para nunca se misturarem dois carros.
  const { marca, modelo } = a.modelo || (a.marca && !b.modelo) ? a : b.marca ? b : a;
  return { marca, modelo, ano: a.ano ?? b.ano, km: a.km ?? b.km, combustivel: a.combustivel ?? b.combustivel, caixa: a.caixa ?? b.caixa, preco: a.preco ?? b.preco };
}

export const historiaDe = (a: AnuncioGravado): HistoriaAnuncio => ({
  fonte: nomeOrigem(a.fonte, a.url), aVenda: a.estado !== 'encerrado', vistoEm: a.visto_em, dias: a.dias, diasMinimo: a.desde_o_inicio, precoInicial: a.preco_inicial, preco: a.preco, precos: a.precos,
});
