import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { criarApp } from '../src/api.ts';
import { ANUNCIOS_POR_IP, SEM_IP_VEZES } from '../src/config/conta.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { criarFicheiros } from '../src/ficheiros/disco.ts';
import { lerAnuncioColado, lerLink, lerTextoAnuncio } from '../src/hooks/anuncioColado.hook.ts';
import { hashToken } from '../src/hooks/conta.hook.ts';
import { caminhoDe } from '../src/hooks/processo.hook.ts';
import { semContas } from '../src/hooks/consulta.hook.ts';
import { lerAnuncio } from '../src/services/anuncioColado.service.ts';
import { criarCentral } from '../src/tempoReal/central.ts';
import type { MarcaCatalogo } from '../src/types/avaliacao.types.ts';
import { bd } from './apoio/bd.ts';

const servidores: Server[] = [];
after(() => { for (const s of servidores) s.close(); });

const m = (modelo: string, anuncios = 10) => ({ modelo, anuncios, grupo: null, versao: null, parte: false });
const CATALOGO: MarcaCatalogo[] = [
  { marca: 'BMW', modelos: [m('serie 3', 90), m('serie 3 320d', 40), m('serie 3 touring', 30), m('serie 3 touring 320d', 20), m('x1')] },
  { marca: 'Mercedes-Benz', modelos: [m('classe a'), m('classe a 180 d'), m('classe c'), m('classe c 220 d'), m('gla')] },
  { marca: 'Peugeot', modelos: [m('208'), m('2008'), m('308 sw')] },
  { marca: 'Renault', modelos: [m('clio', 50), m('megane'), m('megane sport tourer')] },
  { marca: 'Volkswagen', modelos: [m('golf'), m('t-roc')] },
];
const VAZIO = { url: 'https://x.pt/1', site: 'x.pt', texto: '' };
const ler = (texto: string, link = VAZIO) => lerAnuncioColado(link, texto, CATALOGO, 2026);

test('link: aceita só o endereço de um anúncio e tira o que serve para seguir a pessoa', () => {
  assert.deepEqual(lerLink('https://www.olx.pt/d/anuncio/renault-clio-1-5-dci-zen-2018-IDJM0rb.html?utm=x&u=ana#fotos'), { url: 'https://www.olx.pt/d/anuncio/renault-clio-1-5-dci-zen-2018-IDJM0rb.html', site: 'olx.pt', texto: 'd renault clio 1.5 dci zen 2018' });
  assert.equal(lerLink('Vê este anúncio: https://m.olx.pt/d/anuncio/golf-IDa1.html.')!.site, 'olx.pt');
  assert.equal(lerLink('www.standvirtual.com/carros/anuncio/bmw-320-ID8Q1z8L.html')!.url, 'https://www.standvirtual.com/carros/anuncio/bmw-320-ID8Q1z8L.html');
  assert.equal(lerLink('https://www.carmine.pt/carros-usados/x/000c8b5b-52e1-4295-9f8d-d619098bdbee')!.texto, '');
  for (const mau of ['', 'renault clio', 'https://www.olx.pt/', 'javascript:alert(1)', 'https://ana:segredo@olx.pt/x', 'http://localhost/x', 'file:///etc/passwd']) assert.equal(lerLink(mau), null, mau);
});

test('texto: ano, km, preço, combustível e caixa, com e sem etiquetas', () => {
  const { ano, km, preco, combustivel, caixa } = lerTextoAnuncio('Renault Clio 1.5 dCi Zen\n12.500 €\nCombustível: Diesel\nAno: 2018\nQuilómetros: 85.000 km\nCaixa de velocidades: Manual', 2026);
  assert.deepEqual({ ano, km, preco, combustivel, caixa }, { ano: 2018, km: 85000, preco: 12500, combustivel: 'diesel', caixa: 'manual' });
  // Copiado de uma ficha, com a etiqueta numa linha e o valor na outra.
  const ficha = lerTextoAnuncio('Renault Clio\nAno\n2018\nQuilómetros\n85 000 km\nCombustível\nGasolina\nTipo de Caixa\nManual', 2026);
  assert.deepEqual([ficha.ano, ficha.km, ficha.combustivel, ficha.caixa], [2018, 85000, 'gasolina', 'manual']);
  assert.deepEqual([lerTextoAnuncio('Clio Ano 2018 Quilómetros 85000', 2026).ano, lerTextoAnuncio('Clio Ano 2018 Quilómetros 85000', 2026).km], [2018, 85000]);
  assert.deepEqual([lerTextoAnuncio('Clio 120 mil km', 2026).km, lerTextoAnuncio('Clio 90 000 kms', 2026).km, lerTextoAnuncio('Consumo 5.0 l/100 km, 180 km/h', 2026).km], [120000, 90000, null]);
  assert.deepEqual(['Desde 199 €/mês. Preço 9 900 €', '€ 8.750', '7500 euros', '10.990,00 €', 'sem preço'].map(t => lerTextoAnuncio(t, 2026).preco), [9900, 8750, 7500, 10990, null]);
  // O que está no meio da descrição não engana.
  assert.equal(lerTextoAnuncio('Clio 1.2\nVidros elétricos, travão de mão elétrico, ar condicionado automático', 2026).combustivel, null);
  assert.equal(lerTextoAnuncio('Clio 1.2\nar condicionado automático', 2026).caixa, null);
  // O ano mesmo antes dos quilómetros, numa só linha.
  for (const t of ['Clio 2018, 90.000 km', 'Clio 2018 90 000 km', 'Clio 2018, 120 mil km', 'Clio 2018 - 90000km']) assert.equal(lerTextoAnuncio(t, 2026).ano, 2018, t);
  assert.equal(lerTextoAnuncio('Clio, 2015 km', 2026).ano, null);
  assert.deepEqual([lerTextoAnuncio('Clio de 2031', 2026).ano, lerTextoAnuncio('Clio, preço 2.000 €', 2026).ano], [null, null]);
});

test('carro: a marca e o modelo, como estão na lista do site', () => {
  const nome = (t: string) => { const { marca, modelo } = ler(t); return `${marca} ${modelo}`; };
  assert.equal(nome('Vendo Renault Mégane Sport Tourer 1.5 dCi'), 'Renault megane sport tourer');
  assert.equal(nome('BMW 320 d Touring 2016'), 'BMW serie 3 touring 320d');
  assert.equal(nome('BMW Série 3 320d'), 'BMW serie 3 320d');
  assert.equal(nome('BMW 3 Series Touring 320D 2.0 184'), 'BMW serie 3 touring 320d');
  assert.equal(nome('BMW 320 2.0 gasóleo'), 'BMW serie 3 320d');
  assert.equal(nome('BMW 316 1.6'), 'BMW serie 3');
  assert.equal(nome('BMW Série 3 Touring'), 'BMW serie 3 touring');
  assert.equal(nome('Mercedes-Benz C220 CDI'), 'Mercedes-Benz classe c 220 d');
  assert.equal(nome('Mercedes A 180 d'), 'Mercedes-Benz classe a 180 d');
  assert.equal(nome('VW T-Roc 1.0 TSI'), 'Volkswagen t-roc');
  assert.equal(nome('Golf 1.6 TDI'), 'Volkswagen golf');
  assert.deepEqual([ler('Peugeot 2008 1.2 de 2019').modelo, ler('Peugeot 2008 1.2 de 2019').ano, ler('Peugeot 2008').ano], ['2008', 2019, null]);
  // Conhece a marca, mas não inventa o modelo.
  assert.equal(nome('Renault Avantime 2002'), 'Renault null');
  assert.equal(nome('Mesa de jantar em madeira'), 'null null');
});

test('o texto colado vale mais, e o link só completa', () => {
  const link = lerLink('https://www.olx.pt/d/anuncio/renault-clio-1-5-dci-2018-IDx1.html')!;
  assert.deepEqual(ler('', link), { marca: 'Renault', modelo: 'clio', ano: 2018, km: null, combustivel: 'diesel', caixa: null, preco: null });
  assert.deepEqual(ler('Preço 9.000 €, 90.000 km, ano 2017', link), { marca: 'Renault', modelo: 'clio', ano: 2017, km: 90000, combustivel: 'diesel', caixa: null, preco: 9000 });
  assert.deepEqual([ler('BMW X1', link).marca, ler('BMW X1', link).modelo], ['BMW', 'x1']);
});

const OLX = 'https://www.olx.pt/d/anuncio/renault-clio-IDabC1.html', FORA = 'https://www.olx.pt/d/anuncio/renault-clio-IDzzz9.html';
/** Dez Clio de 10.000 € a 10.900 €, o anúncio que se avalia, a 5.000 €, e o mesmo carro noutro site a 5.100 €. */
async function montar() {
  const db = await bd('f', 'g');
  await carregarConcelhos(db);
  await db.query(`insert into execucao (fonte_id, data, estado) select id, current_date - 60, 'completa' from fonte`);
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, ano, km, preco_inicial, preco_atual, estado, primeira_vez, ultima_vez, verificado_em)
    select f.id, 'a' || i, 'https://x.pt/' || i, 'Renault Clio', 'Renault', 'clio', 2018, 80000 + i * 100, 10000 + i * 100, 10000 + i * 100, 'ativo', now(), now(), now() from fonte f, generate_series(0, 9) i where f.nome = 'f'
    union all select f.id, 'eu', case f.nome when 'f' then $1 else 'https://y.pt/eu' end, 'Renault Clio', 'Renault', 'clio', 2018, 80123, 6000, case f.nome when 'f' then 5000 else 5100 end, 'ativo', current_date - 20, current_date, now() from fonte f`, [OLX]);
  await db.query(`insert into historico_preco select id, current_date - 20, 6000 from anuncio where url = $1 union all select id, current_date - 5, 5000 from anuncio where url = $1`, [OLX]);
  for (const n of ['ana', 'rui']) await db.query(`with c as (insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em)
    values ($1, 'Nome', 'Rua', '4050-262', 'Porto', '1312', '1', now()) returning id) insert into sessao (token_hash, conta_id, expira_em) select $2, id, now() + interval '1 day' from c`, [`${n}@exemplo.pt`, hashToken(n)]);
  const s = criarApp(db, 'real', { correio: { enviar: async () => {} }, moradas: { procurar: async () => null, centroDe: async () => null }, relatorios: { proposta: async () => null, criar: async () => null }, fila: { abrir: async () => async () => {}, abrirEmails: async () => async () => {}, abrirAvisos: async () => async () => {} }, segredo: 's'.repeat(32), siteUrl: 'http://localhost:3100', avisos: criarCentral().avisos, ficheiros: criarFicheiros(tmpdir()), recuperacaoPara: 'e@exemplo.pt', stockPara: 'stock@exemplo.pt', partilhaStands: false, cookieSeguro: false, proxyIndicaIp: false }).listen(0);
  servidores.push(s); await new Promise(r => s.once('listening', r));
  const pedir = async (quem: string | null, caminho: string, corpo?: unknown) => {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { ...(quem && { cookie: `sessao=${quem}` }), 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { estado: r.status, cache: r.headers.get('cache-control'), cookie: r.headers.get('set-cookie'), ...await r.json() as any };
  };
  return { db, pedir };
}
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80123, combustivel: null, caixa: null, preco: 5000, reparacao: 0 };

test('o banco reconhece o mesmo anúncio em qualquer forma do link', async () => {
  const db = await bd(), chave = async (u: string) => (await db.query('select link_anuncio($1) c', [u])).rows[0].c;
  for (const [a, b, c] of [
    ['https://www.standvirtual.com/carros/anuncio/7f3a-ID8Q1z8L.html', 'https://standvirtual.com/carros/anuncio/bmw-320-ID8Q1z8L.html', 'standvirtual.com|ID8Q1z8L'],
    ['https://www.olx.pt/d/anuncio/clio-IDJM0rb.html', 'http://m.olx.pt/d/anuncio/outro-titulo-IDJM0rb.html?x=1#y', 'olx.pt|IDJM0rb'],
    ['https://www.custojusto.pt/porto/veiculos/carros-usados/x/clio-17482660', 'https://www.custojusto.pt/lisboa/clio-17482660/', 'custojusto.pt|17482660'],
    ['https://www.carmine.pt/carros-usados/x/000c8b5b-52e1-4295-9f8d-d619098bdbee', 'https://carmine.pt/carros-usados/clio/000C8B5B-52e1-4295-9f8d-d619098bdbee', 'carmine.pt|000c8b5b-52e1-4295-9f8d-d619098bdbee'],
    ['https://www.santogal.pt/abarth/600/3022512/', 'https://santogal.pt/abarth/600/3022512?a=b', 'santogal.pt|/abarth/600/3022512'],
  ] as const) assert.deepEqual([await chave(a), await chave(b)], [c, c]);
  // O código distingue maiúsculas, e num site que não conhecemos o número do fim pode ser outra coisa.
  assert.notEqual(await chave('https://olx.pt/a-IDab.html'), await chave('https://olx.pt/a-IDaB.html'));
  assert.notEqual(await chave('https://x.pt/clio-2018'), await chave('https://x.pt/megane-2018'));
});

test('ler: o que já temos vem do banco, com a história só para quem tem sessão', async () => {
  const { pedir } = await montar(), link = 'https://m.olx.pt/d/anuncio/titulo-novo-IDabC1.html?ref=app';
  const r = await pedir('ana', '/anuncios/ler', { link });
  assert.equal(r.estado, 200); assert.equal(r.cache, 'no-store');
  assert.deepEqual(r.dados.carro, { marca: 'Renault', modelo: 'clio', ano: 2018, km: 80123, combustivel: null, caixa: null, preco: 5000 });
  assert.equal(r.dados.encontrado, true); assert.equal(r.dados.link, 'https://m.olx.pt/d/anuncio/titulo-novo-IDabC1.html');
  const h = r.dados.historia; assert.deepEqual([h.dias, h.diasMinimo, h.aVenda, h.precoInicial, h.preco, h.precos.map((p: any) => p.preco)], [20, false, true, 6000, 5000, [6000, 5000]]);
  const sem = await pedir(null, '/anuncios/ler', { link }); assert.equal(sem.dados.encontrado, true); assert.equal(sem.dados.historia, null);
});

test('ler: um anúncio que não temos lê-se do texto, que não fica guardado nem sai para lado nenhum', async () => {
  const { db, pedir } = await montar(), texto = 'Renault Clio 2018\n9.000 €\n90.000 km\nFalar com Zulmira 912345678';
  const r = await pedir(null, '/anuncios/ler', { link: FORA, texto });
  assert.deepEqual([r.dados.encontrado, r.dados.historia, r.dados.carro], [false, null, { marca: 'Renault', modelo: 'clio', ano: 2018, km: 90000, combustivel: null, caixa: null, preco: 9000 }]);
  assert.ok(!JSON.stringify(r.dados).includes('912345678'));
  const tabelas = (await db.query(`select table_name t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`)).rows;
  for (const { t } of tabelas) assert.equal((await db.query(`select count(*)::int n from ${t} x where x::text like '%912345678%' or x::text like '%Zulmira%'`)).rows[0].n, 0, t);
  // Nunca se abre a página do anúncio.
  const antes = globalThis.fetch, linhas: unknown[] = [], log = console.log;
  globalThis.fetch = (() => { throw new Error('não se abre a página'); }) as typeof fetch; console.log = (...a) => { linhas.push(a); };
  try { await lerAnuncio(db, { link: lerLink(FORA)!, texto }, true); } finally { globalThis.fetch = antes; console.log = log; }
  assert.deepEqual(linhas, []);
});

test('ler: recusa o que não é um link, um texto enorme e pedidos a mais', async () => {
  const { pedir } = await montar();
  const mau = await pedir(null, '/anuncios/ler', { link: 'renault clio' }); assert.equal(mau.estado, 400); assert.deepEqual(mau.erro.campos, [{ campo: 'link', mensagem: 'Cole o link completo do anúncio.' }]);
  assert.equal((await pedir(null, '/anuncios/ler', { link: FORA, texto: 'x'.repeat(10_001) })).erro.campos[0].campo, 'texto');
  let ultimo = 200; for (let i = 0; i < ANUNCIOS_POR_IP * SEM_IP_VEZES && ultimo !== 429; i++) ultimo = (await pedir(null, '/anuncios/ler', {})).estado;
  assert.equal(ultimo, 429);
});

test('a consulta de um anúncio: ele e o mesmo carro noutro site ficam fora da média', async () => {
  const { pedir } = await montar();
  const { dados, estado } = await pedir('ana', '/conta/consultas', { tipo: 'anuncio', entrada, link: OLX + '?x=1' });
  assert.equal(estado, 200);
  assert.deepEqual([dados.tipo, dados.link, dados.mercado, dados.valor, dados.contas], ['anuncio', OLX, 10450, null, null]);
  assert.deepEqual(dados.veredicto, { codigo: 'bom-preco', mensagem: 'Abaixo do mercado' });
  const { visto } = (await pedir('ana', `/conta/consultas/${dados.id}`)).dados, a = visto.avaliacao;
  assert.equal(a.parecidos, 10); assert.ok(a.veiculos.every((v: any) => v.preco >= 10000)); assert.deepEqual(a.porAno, [{ ano: 2018, mediana: 10450, anuncios: 10 }]);
  assert.equal(a.detalhe.minimo, 10000); assert.equal(a.analise.maisBaratos, 0); assert.equal(a.anuncio.precoInicial, 6000);
  assert.ok(a.avisos.includes('É mais barato do que todos os veículos semelhantes.') && !a.avisos.some((x: string) => /Confirme/.test(x)));
  // Uma avaliação normal do mesmo carro continua a contar com todos.
  assert.equal((await pedir('ana', '/avaliacoes', entrada)).dados.parecidos, 11);
  const direta = (await pedir('ana', '/avaliacoes', { ...entrada, anuncio: OLX })).dados; assert.deepEqual([direta.parecidos, direta.anuncio.preco], [10, 5000]);
});

test('diz se está abaixo, dentro ou acima do mercado, também num anúncio que não temos', async () => {
  const { pedir } = await montar(), ver = async (preco: number, km = 80123) => (await pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: FORA, entrada: { ...entrada, preco, km } })).dados.veredicto;
  assert.deepEqual([(await ver(9000)).mensagem, (await ver(10400)).mensagem, (await ver(12000)).mensagem], ['Abaixo do mercado', 'Dentro do mercado', 'Acima do mercado']);
  const pouco = (await pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: FORA, entrada: { ...entrada, ano: 1995 } })).dados; assert.deepEqual([pouco.mercado, pouco.veredicto], [null, null]);
});

test('na lista, nos filtros e na pesquisa tem o seu próprio tipo', async () => {
  const { pedir } = await montar(), novo = (extra = {}) => pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: OLX, entrada, ...extra });
  const a = (await novo()).dados; assert.equal((await novo()).dados.id, a.id); assert.notEqual((await novo({ link: FORA })).dados.id, a.id);
  await pedir('ana', '/conta/consultas', { entrada });
  const lista = await pedir('ana', '/conta/consultas?tipo=anuncio'); assert.equal(lista.meta.total, 2);
  assert.equal((await pedir('ana', '/conta/consultas?tipo=comprar')).meta.total, 1);
  assert.equal((await pedir('ana', '/conta/consultas/resumo')).dados.tipos.find((t: any) => t.tipo === 'anuncio').boas, 2);
  assert.equal((await pedir('ana', '/conta/consultas/pesquisa?q=anuncio')).meta.total, 2);
  assert.equal((await pedir('rui', `/conta/consultas/${a.id}`)).estado, 404);
  assert.equal(caminhoDe(a), `/comparar?ver=anuncio&passo=resultado&consulta=${a.id}`);
  const aberta = (await pedir('ana', `/conta/consultas/${a.id}`)).dados; assert.equal(semContas(aberta), aberta);
  assert.equal((semContas({ ...aberta, contas: { preco: 1 } as any }) as any).contas, null);
});

test('falta o modelo, o ano ou o preço: diz em que campo', async () => {
  const { pedir } = await montar();
  const r = await pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: OLX, entrada: { ...entrada, modelo: null, ano: null, anoMin: 2015, preco: null } });
  assert.deepEqual(r.erro.campos.map((c: any) => c.campo), ['entrada.modelo', 'entrada.ano', 'entrada.preco']);
  assert.equal((await pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: 'x', entrada })).erro.campos[0].campo, 'link');
});

test('sem sessão, a consulta espera pela conta e aparece depois de entrar', async () => {
  const { db, pedir } = await montar();
  const r = await pedir(null, '/consultas-pendentes', { tipo: 'anuncio', link: OLX, entrada }); assert.equal(r.estado, 200); assert.equal(r.dados, null);
  assert.equal((await db.query('select count(*)::int n from consulta')).rows[0].n, 0);
  const pendente = r.cookie.split(';')[0].split('=')[1], s = await pedir(`ana; pendente=${pendente}`, '/consultas-pendentes/abrir', {});
  assert.deepEqual([s.dados.tipo, s.dados.mercado], ['anuncio', 10450]);
});

test('o schema pode correr outra vez, e um banco antigo passa a conhecer o tipo novo sem perder consultas', async () => {
  const { db, pedir } = await montar(), sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'), exec = () => (db as unknown as { exec: (s: string) => Promise<unknown> }).exec(sql);
  const a = (await pedir('ana', '/conta/consultas', { tipo: 'anuncio', link: OLX, entrada })).dados, b = (await pedir('ana', '/conta/consultas', { entrada })).dados;
  await db.query(`alter table consulta alter column tipo_lista set expression as (case coalesce(pedido->>'tipo', 'avaliacao') when 'comparacao' then 'comparar' when 'calculadora' then 'calculadora' else coalesce(pedido->'entrada'->>'operacao', 'comprar') end)`);
  await db.query('drop index anuncio_link');
  const tipos = async () => Object.fromEntries((await db.query('select id, tipo_lista from consulta')).rows.map(l => [l.id, l.tipo_lista]));
  assert.equal((await tipos())[a.id], 'comprar');
  for (let vez = 0; vez < 2; vez++) { await exec(); assert.deepEqual(await tipos(), { [a.id]: 'anuncio', [b.id]: 'comprar' }); }
  const { rows } = await db.query(`explain select 1 from anuncio a where link_anuncio(a.url) = link_anuncio('${OLX}')`); assert.ok(rows.length);
  assert.equal((await db.query(`select count(*)::int n from pg_indexes where indexname = 'anuncio_link'`)).rows[0].n, 1);
});
