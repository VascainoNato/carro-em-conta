import test from 'node:test';
import assert from 'node:assert/strict';
import { classificar, juntarVersao, separarVersao, versoesProximas } from '../src/config/versoes.ts';
import { reclassificar } from '../src/models/anuncio.model.ts';
import { guardar, registarFonte } from '../src/coletor/comparar.ts';
import { nomeFonteApi, recolherApi } from '../src/coletor/thecarapi.ts';
import { lerModeloMini } from '../src/config/mini.ts';
import { pesquisasApi, type PesquisaApi } from '../src/config/modelos.ts';
import { limpar, MARCAS } from '../src/config/marcas.ts';
import { nomeOrigem } from '../src/hooks/mercado.hook.ts';
import { mercado } from '../src/services/mercado.service.ts';
import { jaPassou } from '../src/config/datas.ts';
import { fontesPorRecolher } from '../src/models/execucao.model.ts';
import { escolherRecolhas, orcamentoDeHoje } from '../src/config/orcamento.ts';
import { custoDe, lerModeloApi } from '../src/config/modelos.ts';
import { pedidosGastos, ultimasRecolhas } from '../src/models/execucao.model.ts';
import { bd } from './apoio/bd.ts';

const clio: PesquisaApi = { nome: 'clio', brand: 'RENAULT', model: 'CLIO', marca: 'Renault', lerModelo: () => 'clio' };
const item = (id: number, x: object = {}) => ({ reference_id: String(id), title: 'RENAULT CLIO 1.0 TCE 90       TECHNO', engine: '1.0 Gasoline', year: 2020, price_eur: 10000 + id * 100, mileage_km: 50000 + id,
  fuel_norm: 'Petrol', gearbox_norm: 'Manual', country_code: 'pt', region: 'SETUBAL', last_seen_at: new Date().toISOString().slice(0, -1), source_url: `https://www.piscapisca.pt/${id}`, source_url_redirect: null, ...x });
/** API falsa: páginas de itens, com cursor. Guarda os pedidos feitos. */
const api = (paginas: object[][], total = paginas.flat().length, falha?: { na: number; estado: number }) => {
  const urls: URL[] = [];
  const pedido = (async (u: any, o: any) => {
    const url = new URL(String(u)); urls.push(url);
    assert.equal(o.headers['X-API-Key'], 'k');
    const p = Number(url.searchParams.get('cursor') ?? 0);
    if (falha?.na === p) return new Response('{}', { status: falha.estado });
    return Response.json({ data: { items: paginas[p] }, pagination: { total, next_cursor: p + 1 < paginas.length ? String(p + 1) : null } });
  }) as typeof fetch;
  return { urls, op: { chave: 'k', pedido, pausaMs: 0 } };
};

test('pede só Portugal, segue as páginas e nunca põe a chave no endereço', async () => {
  const { urls, op } = api([[item(1), item(2)], [item(3)]]);
  const r = await recolherApi(clio, op);
  assert.deepEqual([r.anuncios.length, r.completa, r.pedidos], [3, true, 2]);
  assert.ok(urls.every(u => u.searchParams.get('country') === 'pt' && !u.href.includes('api_key')));
  assert.equal(urls[1]!.searchParams.has('limit'), false, 'o cursor não aceita limit');
  assert.deepEqual(r.anuncios[0], { idExterno: '1', url: 'https://www.piscapisca.pt/1', titulo: 'RENAULT CLIO 1.0 TCE 90 TECHNO', preco: 10100, ano: 2020, km: 50001,
    combustivel: 'gasolina', caixa: 'manual', marca: 'Renault', modelo: 'clio', distrito: 'Setúbal' });
  assert.match(urls[0]!.searchParams.get('fields')!, /\bregion\b/);
});
test('deixa de fora outros países, preço sob consulta e ligações inválidas', async () => {
  const { op } = api([[item(1, { country_code: 'es' }), item(2, { price_eur: 0 }), item(3, { source_url: 'javascript:alert(1)' }), item(4, { fuel_norm: null, engine: '1.0 LPG', gearbox_norm: null })]]);
  const r = await recolherApi(clio, op);
  assert.deepEqual(r.anuncios.map(a => [a.idExterno, a.combustivel, a.caixa]), [['4', 'gpl', null]]);
  assert.equal(r.completa, true);
});
test('anúncios que a API já não vê há mais de 3 dias não contam', async () => {
  const ha = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, -1);
  const nome = 'thecarapi_clio', db = await bd(nome);
  await guardar(db, nome, await recolherApi(clio, api([[1, 2, 3, 4].map(i => item(i))]).op), '2026-01-01');
  const r = await recolherApi(clio, api([[item(1), item(2, { last_seen_at: ha(2) }), item(3, { last_seen_at: ha(35) }), item(4, { last_seen_at: null })]]).op);
  assert.deepEqual([r.anuncios.map(a => a.idExterno), r.lidos, r.completa], [['1', '2'], 4, true]);
  const g = await guardar(db, nome, r, '2026-01-02');
  assert.deepEqual([g.completa, g.total, g.guardados], [true, 4, 2], 'o filtro não faz a recolha parecer falhada');
  assert.equal((await mercado(db, { marca: 'renault', modelo: 'clio', ano: 2020 })).resumo.anuncios, 2);
});
test('limite atingido ou leitura incompleta dá recolha parcial', async () => {
  let r = await recolherApi(clio, api([[item(1)], [item(2)]], 2, { na: 1, estado: 429 }).op);
  assert.deepEqual([r.anuncios.length, r.completa, r.semAcesso], [1, false, true]);
  r = await recolherApi(clio, api([[item(1)]], 50).op);
  assert.deepEqual([r.completa, r.semAcesso], [false, false]); assert.match(r.nota!, /1 de 50/);
  r = await recolherApi(clio, api([[]], 0).op);
  assert.equal(r.completa, false);
  r = await recolherApi(clio, api([[{ outro: 1 }]]).op);
  assert.match(r.nota!, /mudou/);
});
test('não começa uma recolha que não cabe nos pedidos do dia', async () => {
  let n = 0;
  const pedido = (async () => { n++; return Response.json({ data: { items: [item(1)] }, pagination: { total: 1000, next_cursor: 'x' } }, { headers: { 'x-ratelimit-remaining': '8' } }); }) as unknown as typeof fetch;
  const r = await recolherApi(clio, { chave: 'k', pedido, pausaMs: 0 });
  assert.deepEqual([n, r.anuncios.length, r.completa], [1, 0, false]); assert.match(r.nota!, /só restam 8/);
});
test('o agendador só vê o que está autorizado e por recolher hoje', async () => {
  const db = await bd('a', 'b'); await registarFonte(db, 'c', null);
  await guardar(db, 'a', await recolherApi(clio, api([[item(1)]]).op), '2026-01-01');
  assert.deepEqual(await fontesPorRecolher(db, ['a', 'b', 'c'], '2026-01-01'), ['b']);
  assert.equal((await fontesPorRecolher(db, ['a', 'b', 'c'], '2026-01-02')).length, 2);
  assert.deepEqual(['2026-01-01T02:59:00Z', '2026-01-01T03:00:00Z', '2026-07-01T02:00:00Z', '2026-01-01T00:05:00Z'].map(d => jaPassou('03:00', new Date(d))), [false, true, true, false]);
});
test('o mesmo carro repetido dentro da fonte conta uma vez', async () => {
  const nome = nomeFonteApi(clio), db = await bd(nome);
  const r = await recolherApi(clio, api([[item(1), item(2), item(3), item(9, { price_eur: 10300, mileage_km: 50003, source_url: 'https://www.olx.pt/9' })]]).op);
  await guardar(db, nome, r, '2026-01-01');
  const { resumo } = await mercado(db, { marca: 'renault', modelo: 'clio', ano: 2020 });
  assert.deepEqual([resumo.anuncios, resumo.mediana], [3, 10200]);
});
test('cada pesquisa tem nome único e uma marca conhecida', () => {
  assert.equal(new Set(pesquisasApi.map(nomeFonteApi)).size, pesquisasApi.length);
  assert.ok(pesquisasApi.every(m => MARCAS[limpar(m.marca)] === m.marca));
});
test('a tabela mostra o site do anúncio', () => {
  assert.equal(nomeOrigem('thecarapi_clio', 'https://www.standvirtual.com/x'), 'standvirtual');
  assert.equal(nomeOrigem('thecarapi_clio', 'https://www.theparking.eu/x'), 'thecarapi');
  assert.equal(nomeOrigem('stand_silva', 'https://www.olx.pt/x'), 'stand_silva');
});
test('Mini: pede desde 2006 e deixa de fora anos anteriores e preços de chamariz', async () => {
  const mini = pesquisasApi.find(p => p.nome === 'mini')!;
  const { urls, op } = api([[item(1, { title: 'MINI MINI COOPER S 1.6 175 2WD', model: 'MINI', engine: '1.6 Gasoline', year: 2008 }), item(2, { year: 2004 }), item(3, { price_eur: 199 })]]);
  const r = await recolherApi(mini, op);
  assert.equal(urls[0]!.searchParams.get('year_from'), '2006'); assert.equal(urls[0]!.searchParams.has('model'), false);
  assert.deepEqual(r.anuncios.map(a => [a.marca, a.modelo]), [['Mini', 'cooper s']]);
});
test('Mini: a versão tem de bater certo com o combustível e a potência', () => {
  const casos: [string, string, string | null, string][] = [
    ['MINI MINI COOPER 1.5 136 CLASSIC 2WD', 'MINI', 'gasolina', 'cooper'],
    ['MINI COUNTRYMAN COOPER D 1.6 112 2WD', 'COUNTRYMAN', 'diesel', 'countryman cooper d'],
    ['MINI MINI ONE 1.5 95 2WD', 'MINI', 'diesel', 'one d'],
    ['MINI CABRIO COOPER S 1.6 170 2WD', 'CABRIO', 'gasolina', 'cabrio cooper s'],
    ['MINI COUNTRYMAN COOPER SE 1.5 224 ALL4', 'COUNTRYMAN', 'hibrido', 'countryman cooper se'],
    ['MINI MINI COOPER 1.4 95 2WD', 'MINI', 'gasolina', 'one'],
    ['MINI MINI COOPER 1.6 98 2WD', 'MINI', 'gasolina', 'one'],
    ['MINI MINI COOPER 1.6 184 2WD', 'MINI', 'gasolina', 'versao nao indicada'],
    ['MINI MINI COOPER 1.6 120 2WD', 'MINI', 'gasolina', 'cooper'],
    ['MINI MINI COOPER S 1.6 120 2WD', 'MINI', 'gasolina', 'versao nao indicada'],
    ['MINI COUNTRYMAN COOPER SE 1.5 125 ALL4', 'COUNTRYMAN', 'gasolina', 'countryman cooper se'],
    ['MINI CLUBMAN JOHN COOPER WORKS 2.0 306 ALL4', 'CLUBMAN', 'gasolina', 'clubman john cooper works'],
    ['MINI MINI JOHN COOPER WORKS 1.5 95 2WD', 'MINI', 'diesel', 'versao nao indicada'],
    ['MINI MINI COOPER D 1.6 122 2WD', 'MINI', 'gasolina', 'versao nao indicada'],
    ['MINI MINI 1.6 120 2WD', 'MINI', 'gasolina', 'versao nao indicada'],
  ];
  for (const [t, model, c, esperado] of casos) assert.equal(lerModeloMini(t, model, c), esperado, t);
});
test('as carrinhas comerciais têm nomes portugueses e nenhum modelo é pedido duas vezes', () => {
  const vw = pesquisasApi.find(p => p.nome === 'volkswagen_comerciais')!;
  assert.deepEqual(['CADDY UTILITAIRE', 'VITO FOURGON', 'V-CLASS', 'TRANSIT CUSTOM', null].map(m => vw.lerModelo('', m, null)), ['caddy van', 'vito', 'classe v', 'transit custom', null]);
  const pedidos = pesquisasApi.flatMap(p => (p.model ?? '*').split(',').map(m => `${p.brand} ${m}`));
  assert.equal(new Set(pedidos).size, pedidos.length);
  const inteiras = new Set(pesquisasApi.filter(p => !p.model).map(p => p.brand));
  assert.ok(pesquisasApi.every(p => !p.model || !inteiras.has(p.brand)));
});
test('o nome do modelo da API fica como se escreve em Portugal', () => {
  assert.deepEqual(['3 SERIES TOURING', 'A-CLASS', 'CLA-CLASS', 'CLA-CLASS SHOOTING BRAKE', 'T-ROC', '#1', '2', null, ''].map(m => lerModeloApi('', m)), ['serie 3 touring', 'classe a', 'cla', 'cla shooting brake', 't-roc', '#1', '2', null, null]);
});
test('o orçamento divide o mês pelos dias que faltam, sem passar do limite do dia', () => {
  const l = { dia: 500, mes: 3000 };
  assert.equal(orcamentoDeHoje('2027-01-01', { hoje: 0, mes: 0 }, l), 96);
  assert.equal(orcamentoDeHoje('2026-12-30', { hoje: 100, mes: 1100 }, l), 400);
  assert.equal(orcamentoDeHoje('2026-12-31', { hoje: 0, mes: 2900 }, l), 100);
  assert.equal(orcamentoDeHoje('2026-12-31', { hoje: 10, mes: 3500 }, l), 0);
});
test('recolhe primeiro as novas, depois as mais antigas, e pára quando não cabe', () => {
  const p = (nome: string, custo: number, ultima: string | null) => ({ nome, custo, ultima });
  const l = [p('ontem', 10, '2026-01-02'), p('antiga', 30, '2026-01-01'), p('nova', 20, null)];
  assert.deepEqual([100, 55, 45, 10].map(o => escolherRecolhas(l, o).map(x => x.nome)), [['nova', 'antiga', 'ontem'], ['nova', 'antiga'], ['nova'], []]);
});
test('os gastos e o custo vêm das recolhas guardadas', async () => {
  const db = await bd('thecarapi_a', 'outra'), um = await recolherApi(clio, api([[item(1)]]).op);
  await guardar(db, 'thecarapi_a', { ...um, lidos: 250 }, '2026-01-31'); await guardar(db, 'thecarapi_a', { ...um, lidos: 101 }, '2026-02-01'); await guardar(db, 'outra', { ...um, lidos: 900 }, '2026-02-02');
  assert.deepEqual(await pedidosGastos(db, 'thecarapi_', '2026-02-02'), { hoje: 0, mes: 2 });
  const u = await ultimasRecolhas(db, ['thecarapi_a']);
  assert.deepEqual([u.get('thecarapi_a')!.data, custoDe(clio, u.get('thecarapi_a')!.total), custoDe(clio)], ['2026-02-01', 2, 25]);
});
test('separa os desportivos pelo nome e pela potência', () => {
  const ler = (marca: string, modelo: string, titulo: string, combustivel = 'gasolina') => classificar(marca, modelo, titulo, combustivel).modelo;
  const casos: [string, string, string, string, string?][] = [
    ['BMW', 'serie 3', 'BMW 3 SERIES M3 COMPETITION 3.0 510', 'm3'], ['BMW', 'serie 3', 'BMW 3 SERIES M340I 3.0 374', 'serie 3'], ['BMW', 'serie 3', 'BMW 3 SERIES 330E 2.0 292 M SPORT', 'serie 3'], ['BMW', 'serie 3 touring', 'BMW 3 SERIES TOURING M3 3.0 510', 'm3 touring'], ['BMW', 'x3', 'BMW X3 M3', 'x3'],
    ['Volkswagen', 'golf', 'VOLKSWAGEN GOLF GTI 2.0 245 2WD', 'golf gti'], ['Volkswagen', 'golf', 'VOLKSWAGEN GOLF R 2.0 TSI 333', 'golf r'], ['Volkswagen', 'golf', 'VOLKSWAGEN GOLF R32 V6 3.2 250', 'golf r32'], ['Volkswagen', 'golf', 'VOLKSWAGEN GOLF 1.4 TSI 122 R LINE', 'golf'], ['Volkswagen', 'golf', 'VOLKSWAGEN GOLF GTI 1.6 TDI 110', 'golf', 'diesel'],
    ['Renault', 'megane', 'RENAULT MEGANE RS TROPHY 2.0 TCE 275', 'megane rs'], ['Renault', 'clio', 'RENAULT CLIO RS 1.0 TCE 90 RS LINE', 'clio'], ['Renault', 'megane', 'RENAULT MEGANE 1.3 TCE 160 RS LINE', 'megane'],
    ['Honda', 'civic', 'HONDA CIVIC TYPE R 2.0 310', 'civic type r'], ['Honda', 'civic', 'HONDA CIVIC TYPE R 2WD', 'civic type r'], ['Honda', 'civic', 'HONDA CIVIC TYPE R 1.4 90', 'civic'],
    ['Toyota', 'yaris', 'TOYOTA YARIS GR 1.6 261 4WD', 'yaris gr'], ['Toyota', 'yaris', 'TOYOTA YARIS 1.5 100 GR SPORT', 'yaris'], ['Toyota', 'yaris', 'TOYOTA YARIS GR SPORT 1.5', 'yaris'], ['Skoda', 'octavia', 'SKODA OCTAVIA RS 2.0 TDI 184', 'octavia rs', 'diesel'],
    ['Audi', 'a3 sportback', 'AUDI A3 SPORTBACK RS3 2.5 TFSI 400 QUATTRO', 'a3 sportback rs3'], ['Audi', 'a1', 'AUDI A1 S1 2.0 TDI 143 S LINE 2WD', 'a1', 'diesel'], ['Audi', 'a4 avant', 'AUDI A4 AVANT RS4 2.0 TDI 150', 'a4 avant', 'diesel'],
    ['Audi', 'q3', 'AUDI RS Q3 2.5 400 QUATTRO', 'q3 rs'], ['Audi', 'q5', 'AUDI SQ5 V6 3.0 BITDI 313 QUATTRO', 'q5 sq5', 'diesel'], ['Audi', 'a3', 'AUDI A3 2.0 TDI 150 S LINE', 'a3', 'diesel'],
    ['Seat', 'leon', 'SEAT LEON CUPRA 280 2.0 TSI 280 2WD', 'leon cupra'], ['Seat', 'leon', 'SEAT LEON CUPRA 1.4 TSI 150 FR 2WD', 'leon'], ['Opel', 'astra', 'OPEL ASTRA OPC 1.6 180 COSMO 2WD', 'astra'],
    ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 45 AMG S 2.0 421', 'a 45 amg'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 35 AMG 116 2WD', 'classe a'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 220 2.0 140 AMG LINE', 'classe a', 'diesel'],
  ];
  for (const [marca, modelo, titulo, espera, combustivel] of casos) assert.equal(ler(marca, modelo, titulo, combustivel), espera, titulo);
});
test('lê a versão só quando o título a diz', () => {
  const casos: [string, string, string, string | null, string | null][] = [
    ['BMW', 'serie 1', 'BMW 1 SERIES 116D 1.5 116', 'diesel', '116d'], ['BMW', 'serie 3', 'BMW 3 SERIES 330E 2.0 292', 'gasolina', '330e'], ['BMW', 'serie 1', 'BMW 1 SERIES M135I 2.0 306', 'gasolina', 'm135i'], ['BMW', 'serie 3', 'BMW 3 SERIES 318TDS', 'diesel', '318d'],
    ['BMW', 'serie 3', 'BMW 3 SERIES 316 1.6 102', 'gasolina', '316i'], ['BMW', 'serie 3', 'BMW 3 SERIES 316 1.6 102', null, null], ['BMW', 'serie 1', 'BMW 1 SERIES 170', 'diesel', null], ['BMW', 'serie 1', 'BMW 1 SERIES 2.0', 'diesel', null], ['BMW', 'serie 3 touring', 'BMW 3 SERIES TOURING 320D 2.0', 'diesel', '320d'],
    ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 180 1.5 116', 'diesel', '180 d'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 200 1.3 163', 'gasolina', '200'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 250 1.3 218', 'gasolina', '250 e'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS A 250 2.0 224', 'gasolina', '250'], ['Mercedes-Benz', 'classe a', 'MERCEDES A-CLASS 1.3 218', 'hibrido', null],
    ['Mercedes-Benz', 'classe c', 'MERCEDES C-CLASS C 300 DE AMG LINE', 'gasolina', '300 de'], ['Mercedes-Benz', 'classe c', 'MERCEDES C-CLASS C 220 2.1', 'diesel', '220 d'],
    ['Renault', 'clio', 'RENAULT CLIO 1.5 DCI 90', 'diesel', null],
  ];
  for (const [marca, modelo, titulo, combustivel, espera] of casos) {
    const c = classificar(marca, modelo, titulo, combustivel);
    assert.deepEqual([c.modelo, c.variante], [modelo, espera], titulo);
    assert.deepEqual(separarVersao(juntarVersao(modelo, espera)), { modelo, variante: espera }, 'ida e volta');
  }
  assert.deepEqual(versoesProximas('320d', ['330d', '325d', '318d', '320i', '320d', '316d']), ['318d', '316d', '325d']);
  assert.deepEqual(versoesProximas('180 d', ['200 d', '160 d', '220 d', '180', '180 d']), ['160 d', '200 d']);
});
test('os anúncios já gravados acertam-se uma só vez', async () => {
  const db = await bd('a');
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, combustivel, preco_inicial, preco_atual, primeira_vez, ultima_vez, verificado_em, chave)
    select f.id, t, 'https://x.pt', 'BMW 3 SERIES ' || t, 'BMW', 'serie 3', 'diesel', 1, 1, now(), now(), now(), 'bmw|serie 3|2020|1|1' from fonte f, unnest(array['M3 CS 3.0 551', '320D 2.0', '2.0']) t`);
  assert.deepEqual([await reclassificar(db, classificar), await reclassificar(db, classificar)], [2, 0]);
  assert.deepEqual((await db.query('select modelo, variante, chave from anuncio order by id_externo')).rows.map((l: any) => [l.modelo, l.variante, l.chave]),
    [['serie 3', null, 'bmw|serie 3|2020|1|1'], ['serie 3', '320d', 'bmw|serie 3|2020|1|1'], ['m3', null, 'bmw|m3|2020|1|1']]);
});
