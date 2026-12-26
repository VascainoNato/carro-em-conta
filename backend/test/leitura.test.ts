import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lerCsv } from '../src/coletor/csv.ts';
import { extrairListagem, lerTexto } from '../src/coletor/extrair.ts';
import { fontes } from '../src/coletor/fontes.ts';
import { recolherWeb } from '../src/coletor/web.ts';

const sv = fontes[0]!, pp = fontes[1]!, olx = fontes[2]!;
const cartao = (id: string, titulo: string, preco: string, extra: string) =>
  `<article><a href="/carros/anuncio/x-y-ID${id}.html"><img></a><h2><a href="/carros/anuncio/x-y-ID${id}.html">${titulo}</a></h2><p>1 499 cm3 • 102 cv</p><ul>${extra}</ul><h3>${preco}</h3><span>EUR</span></article>`;
const pagina = (c: string) => `<html><body><main><div>${c}</div></main></body></html>`;

test('lê cartões e não confunde modelo, cilindrada ou prestação', () => {
  const html = pagina(cartao('8Q1a', 'Peugeot 2008 1.5 BlueHDi', '16 990', '<li>71 500 km</li><li>Diesel</li><li>Manual</li><li>2021</li>') + cartao('8Q2b', 'Renault Clio', '12.900', '<li>2020</li><li>88 000 km</li><li>Gasolina</li>'));
  const [a, b] = extrairListagem(html, 'https://www.standvirtual.com/', sv.linkAnuncio);
  assert.deepEqual([a!.idExterno, a!.titulo, a!.preco, a!.ano, a!.km, a!.combustivel, a!.caixa], ['8Q1a', 'Peugeot 2008 1.5 BlueHDi', 16990, 2021, 71500, 'diesel', 'manual']);
  assert.deepEqual([b!.preco, b!.ano, b!.km], [12900, 2020, 88000]);
  assert.deepEqual(lerTexto('199 €/mês | 15 500 € | 1998 cm3 | 5,1 l/100 km | 90 000 km | 2019'), { preco: 15500, km: 90000, ano: 2019, combustivel: null, caixa: null });
});
test('lê o preço partido por etiquetas e ignora scripts e links repetidos', () => {
  const html = pagina(`<article><a href="/carros/anuncio/a-ID1a.html"><img></a><a href="/carros/anuncio/a-ID1a.html">Fiat 500 Lounge</a><script>var x = "1 000 €"</script><p><b>9 750</b> €</p><p>45 000 km</p><p>2019</p></article>`);
  const l = extrairListagem(html, 'https://www.standvirtual.com/', sv.linkAnuncio);
  assert.deepEqual(l.map(a => [a.preco, a.km, a.ano]), [[9750, 45000, 2019]]);
});
test('reconhece os links reais de cada site', () => {
  assert.equal('https://www.standvirtual.com/carros/anuncio/renault-zoe-ID8Q1g7z.html'.match(sv.linkAnuncio)?.[1], '8Q1g7z');
  assert.equal('/carros/usados/dacia-sandero-gpl/PLD9N?vw=MTc5'.match(pp.linkAnuncio)?.[1], 'PLD9N');
  assert.equal('https://www.olx.pt/d/anuncio/bmw-330-IDJoIuE.html'.match(olx.linkAnuncio)?.[1], 'JoIuE');
});
test('percorre páginas, pára no fim e respeita robots.txt e bloqueios', async () => {
  const site = (robots: string, corta = 99) => (async (u: any) => {
    if (String(u).endsWith('robots.txt')) return new Response(robots);
    const p = Number(new URL(String(u)).searchParams.get('page'));
    if (p >= corta) return new Response('', { status: 403 });
    return new Response(pagina(p <= 2 ? cartao(`P${p}a`, 'Renault Clio', '10 000', '') + cartao(`P${p}b`, 'Renault Clio', '11 000', '') : ''));
  }) as typeof fetch;
  const op = { ua: 'Bot/1', pausaMs: 0 };
  let r = await recolherWeb(sv, { ...op, pedido: site('') });
  assert.equal(r.anuncios.length, 4); assert.equal(r.completa, true);
  r = await recolherWeb(sv, { ...op, pedido: site('User-agent: *\nDisallow: /carros') });
  assert.equal(r.anuncios.length, 0); assert.match(r.nota!, /robots/);
  r = await recolherWeb(sv, { ...op, pedido: site('', 2) });
  assert.equal(r.anuncios.length, 2); assert.equal(r.completa, false);
});
test('lê o CSV de um stand', async () => {
  const l = lerCsv(await readFile(new URL('../exemplos/stand.csv', import.meta.url), 'utf8'));
  assert.deepEqual([l.length, l[1]!.preco, l[1]!.ano], [2, 16500, 2020]);
});
