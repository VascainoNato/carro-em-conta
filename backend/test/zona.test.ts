import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar, registarFonte } from '../src/coletor/comparar.ts';
import { hoje, somarDias } from '../src/config/datas.ts';
import { faltaAte, montarListas } from '../src/hooks/zona.hook.ts';
import { refazerZonas } from '../src/models/zona.model.ts';
import { criarEnvioAviso } from '../src/services/notificacao.service.ts';
import { tratarAvisos, tratarResumos } from '../src/services/zona.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import type { LinhaZona } from '../src/types/zona.types.ts';
import { comContas, SEM_FILA } from './apoio/contas.ts';

const ha = (n: number) => somarDias(hoje(), -n);
const an = (id: string, mais: Partial<AnuncioLido> = {}): AnuncioLido => ({ idExterno: id, url: `https://x.pt/${id}`, titulo: 'Renault Clio 1.5', preco: 9000, ano: 2018, km: 70_000 + id.charCodeAt(0) * 100 + Number(id.slice(1)) * 7, combustivel: 'diesel', caixa: 'manual', marca: 'Renault', modelo: 'clio', distrito: 'Porto', ...mais });
const varios = (n: number, letra: string, mais: Partial<AnuncioLido> = {}) => Array.from({ length: n }, (_, i) => an(`${letra}${i + 1}`, mais));
async function montar() {
  const m = await comContas(), pedidos: number[] = []; await registarFonte(m.db, 'a', 'teste');
  const recolher = (anuncios: AnuncioLido[], dia: string) => guardar(m.db, 'a', { anuncios, completa: true, nota: null }, dia);
  const ctx = { db: m.db, avisos: { enviar: () => {} }, fila: { ...SEM_FILA, abrirAvisos: async () => async (_: unknown, n: number) => { pedidos.push(n); } } };
  const sino = async (c: { cookie: string }, tipo: string) => ((await m.pedir('GET', '/notificacoes', undefined, c.cookie)).json.dados as any[]).filter(n => n.tipo === tipo);
  const zona = async (c: { cookie: string }, q = '') => (await m.pedir('GET', `/zona${q}`, undefined, c.cookie)).json.dados, lista = (z: any, nome: string) => z.listas.find((l: any) => l.lista === nome);
  return { ...m, pedidos, recolher, ctx, sino, zona, lista };
}
const OUTROS = ['Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro', 'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Santarém', 'Setúbal', 'Viana do Castelo', 'Vila Real', 'Viseu'];
const GRUPOS = [{ grupo: 'sua', zonas: ['Porto'] }, { grupo: 'conjuntos', zonas: ['Portugal inteiro', 'Continente'] }, { grupo: 'ilhas', zonas: ['Madeira', 'Açores'] }, { grupo: 'distritos', zonas: OUTROS }];
const linha = (modelo: string, l: Partial<LinhaZona> = {}): LinhaZona => ({ marca: 'X', modelo, anuncios: 20, mediana: 1000, antes: null, saidas: 0, diasSair: null, parado: 5, ...l });
const HISTORICO = { inicio: '2026-01-01', fim: '2026-12-28' };

test('cada lista só leva o que tem dados suficientes, pela ordem certa', () => {
  const linhas = [linha('rapido', { saidas: 30, diasSair: 6 }), linha('lento', { saidas: 12, diasSair: 40, parado: 60 }), linha('raro', { anuncios: 3 }), linha('unico', { anuncios: 2 }), linha('subiu', { antes: 800 }), linha('desceu', { antes: 1250 }), linha('poucas', { saidas: 9, diasSair: null }), linha('igual', { antes: 1000 }), linha('curto', { anuncios: 14, antes: 500 })];
  const ver = (lista: string) => montarListas(linhas, HISTORICO, 30).find(l => l.lista === lista)!.linhas.map(l => l.modelo);
  assert.deepEqual(ver('depressa'), ['rapido', 'lento']); assert.deepEqual(ver('pouca-oferta'), ['rapido'], 'há menos à venda do que os que saíram'); assert.equal(ver('menos')[0], 'raro'); assert.ok(!ver('mais').includes('unico'));
  assert.equal(ver('parados')[0], 'lento'); assert.deepEqual([ver('subidas'), ver('descidas')], [['subiu'], ['desceu']]);
  assert.equal(montarListas(Array.from({ length: 20 }, (_, i) => linha(`m${i}`)), HISTORICO, 30)[0]!.linhas.length, 8);
});
test('com poucos dias de recolha diz-se a partir de quando há dados, sem inventar', () => {
  const h = { inicio: '2026-12-25', fim: '2026-12-28' }, g = montarListas([linha('a', { saidas: 30, diasSair: 2, antes: 800 })], h, 90), ate = Object.fromEntries(g.map(l => [l.lista, l.disponivelEm]));
  assert.deepEqual(ate, { mais: null, menos: null, depressa: '2027-01-23', 'pouca-oferta': '2027-01-23', parados: '2027-01-23', subidas: '2027-03-24', descidas: '2027-03-24' });
  assert.ok(g.filter(l => l.disponivelEm).every(l => !l.linhas.length)); assert.equal(faltaAte({ inicio: null, fim: null }, 30), null); assert.equal(faltaAte({ inicio: '2026-12-01', fim: '2026-12-30' }, 30), null);
});
test('as contas separam distritos e ilhas, e não contam saídas de quem já lá estava no início', async () => {
  const m = await montar(), dono = await m.lojista('dono'), antigos = varios(16, 'a'), lisboa = varios(4, 'l', { distrito: 'Lisboa', preco: 12_000 }), ilhas = varios(3, 'm', { distrito: 'Madeira', preco: 20_000 }), semSitio = varios(40, 's', { distrito: null, preco: 50_000 });
  const fixos = [...antigos, ...lisboa, ...ilhas, ...semSitio]; await m.recolher(fixos, ha(40)); for (const d of [20, 8]) await m.recolher([...fixos, ...varios(12, 'n', { preco: 7000 })], ha(d));
  // Os doze novos e dois dos antigos deixam de aparecer. Os antigos não contam: não se sabe quando foram publicados.
  const ficam = fixos.filter(a => !['a1', 'a2'].includes(a.idExterno)).map(a => (a.idExterno.startsWith('a') ? { ...a, preco: 8100 } : a)); for (const d of [6, 5, 4, 3, 0]) await m.recolher(ficam, ha(d));
  const porto = await m.zona(dono), mais = m.lista(porto, 'mais').linhas; assert.deepEqual([porto.zona, porto.zonas, porto.dias, porto.atualizado], ['Porto', GRUPOS, 30, hoje()]);
  assert.equal(mais.length, 1); const [clio] = mais; assert.deepEqual([clio.anuncios, clio.mediana, clio.saidas], [14, 8100, 12]); assert.ok(clio.diasSair >= 12 && clio.diasSair < 20, String(clio.diasSair));
  assert.equal(clio.antes, 9000); const todo = m.lista(await m.zona(dono, '?zona=continente'), 'mais').linhas[0]; assert.equal(todo.anuncios, 18, 'sem as ilhas e sem quem não diz onde está');
  assert.deepEqual(m.lista(await m.zona(dono, '?zona=continente'), 'descidas').linhas.map((l: any) => l.modelo), ['clio']); assert.equal((await m.zona(dono, '?dias=90')).listas.at(-1).disponivelEm, ha(40 - 89));
  await refazerZonas(m.db); assert.deepEqual(await m.zona(dono), porto, 'refazer dá o mesmo');
});
test('escolhe-se qualquer zona, e os filtros dão as mesmas contas só com os anúncios que os cumprem', async () => {
  const m = await montar(), dono = await m.lojista('dono'), q = (o: Record<string, string>) => `?${new URLSearchParams(o)}`;
  const todos = [...varios(16, 'a'), ...varios(6, 'g', { combustivel: 'gasolina', preco: 6000, ano: 2012 }), ...varios(4, 'l', { distrito: 'Lisboa', preco: 12_000 }), ...varios(3, 'm', { distrito: 'Madeira', preco: 20_000 }), ...varios(25, 's', { distrito: null, preco: 50_000 })], novos = varios(12, 'n', { preco: 7000 });
  await m.recolher(todos, ha(40)); for (const d of [35, 29, 20, 8]) await m.recolher([...todos, ...novos], ha(d)); for (const d of [6, 5, 4, 3, 0]) await m.recolher(todos.map(a => (a.idExterno.startsWith('a') ? { ...a, preco: 8100 } : a)), ha(d));
  const mais = async (o: Record<string, string>) => { const z = await m.zona(dono, q(o)); return [z.zona, m.lista(z, 'mais').linhas.map((l: any) => [l.anuncios, l.mediana])]; };
  assert.deepEqual(await mais({ zona: 'Madeira' }), ['Madeira', [[3, 20_000]]]); assert.deepEqual(await mais({ zona: 'Açores' }), ['Açores', []]); assert.deepEqual((await mais({ zona: 'Lisboa' }))[1], [[4, 12_000]]);
  assert.equal((await mais({ zona: 'Continente' }))[1][0][0], 26); assert.equal((await mais({ zona: 'Portugal inteiro' }))[1][0][0], 54, 'com as ilhas e com quem não diz onde está');
  // Um filtro que deixa passar tudo dá exatamente o que já estava feito, em todas as zonas e janelas.
  for (const zona of ['distrito', 'continente', 'Madeira', 'Portugal inteiro']) for (const dias of ['30', '90']) assert.deepEqual(await m.zona(dono, q({ zona, dias, precoMin: '1' })), await m.zona(dono, q({ zona, dias })), `${zona} ${dias}`);
  assert.deepEqual((await mais({ combustivel: 'gasolina' }))[1], [[6, 6000]]); assert.deepEqual((await mais({ anoMin: '2015', precoMax: '9000' }))[1], [[16, 8100]]); assert.deepEqual((await mais({ marca: 'renault', modelo: 'clio', zona: 'Lisboa', precoMin: '12000', precoMax: '12000' }))[1], [[4, 12_000]]);
  assert.deepEqual((await mais({ marca: 'Fiat' }))[1], []); assert.equal(m.lista(await m.zona(dono, q({ combustivel: 'diesel' })), 'depressa').linhas[0].saidas, 12); assert.equal(m.lista(await m.zona(dono, q({ combustivel: 'gasolina' })), 'depressa').linhas.length, 0);
  for (const [o, campo] of [[{ zona: 'Espanha' }, 'zona'], [{ anoMin: '2020', anoMax: '2018' }, 'anoMax'], [{ precoMin: '-1' }, 'precoMin'], [{ modelo: 'clio' }, 'marca'], [{ combustivel: 'vapor' }, 'combustivel']] as const) { const r = await m.pedir('GET', `/zona${q(o as any)}`, undefined, dono.cookie); assert.deepEqual([r.estado, r.json.erro.campos[0].campo], [400, campo]); }
  const criar = async (zona: string) => (await m.pedir('POST', '/zona/avisos', { marca: 'Renault', zona }, dono.cookie)).json.dados[0]; await m.recolher([...todos, an('z1', { distrito: 'Madeira' }), an('z2', { distrito: null })], hoje());
  assert.deepEqual([(await criar('Madeira')).novos, (await criar('Portugal inteiro')).novos, (await criar('Açores')).novos], [1, 2, 0]);
});
test('o vendedor não vê o mercado, e cada um tem os seus avisos', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), gil = await m.gerente('gil', dono); assert.equal((await m.pedir('GET', '/zona')).estado, 401); for (const c of [rita]) for (const [metodo, caminho] of [['GET', '/zona'], ['GET', '/zona/avisos'], ['POST', '/zona/avisos']] as const) assert.equal((await m.pedir(metodo, caminho, metodo === 'POST' ? {} : undefined, c.cookie)).estado, 403);
  await m.db.query("update conta set concelho_codigo = '1106' where id = $1", [gil.id]); assert.equal((await m.zona(gil)).zona, 'Porto', 'vale o distrito do stand');
  assert.equal((await m.pedir('GET', '/zona?dias=45', undefined, dono.cookie)).estado, 400);
  const criar = (corpo: object, c = dono) => m.pedir('POST', '/zona/avisos', corpo, c.cookie); assert.equal((await criar({ marca: 'Renault', anoMin: 2020, anoMax: 2018 })).json.erro.campos[0].campo, 'anoMax');
  const [a] = (await criar({ marca: 'Renault', modelo: 'clio', zona: 'continente' })).json.dados; assert.deepEqual([a.zona, a.novos], ['Continente', 0]);
  assert.deepEqual((await m.pedir('GET', '/zona/avisos', undefined, gil.cookie)).json.dados, []); for (const metodo of ['GET', 'DELETE']) assert.equal((await m.pedir(metodo, `/zona/avisos/${a.id}`, undefined, gil.cookie)).estado, 404);
  for (let i = 0; i < 19; i++) await criar({ marca: 'Renault' }); assert.equal((await criar({ marca: 'Renault' })).json.erro.codigo, 'LIMITE_ATINGIDO');
  assert.equal((await m.pedir('DELETE', `/zona/avisos/${a.id}`, undefined, dono.cookie)).json.dados.length, 19);
});
test('um particular vê a zona da morada, segue modelos e é avisado, mas nunca recebe o resumo da loja', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui'); await m.db.query("update conta set concelho_codigo = '1106' where id = $1", [ana.id]);
  const base = [...varios(5, 'a'), ...varios(4, 'l', { distrito: 'Lisboa' })]; await m.recolher(base, ha(3));
  const z = await m.zona(ana); assert.deepEqual([z.zona, z.zonas[0], (await m.zona(rui)).zona, (await m.zona(ana, '?zona=Porto')).zona], ['Lisboa', { grupo: 'sua', zonas: ['Lisboa'] }, 'Porto', 'Porto']);
  const [a] = (await m.pedir('POST', '/zona/avisos', { marca: 'Renault', modelo: 'clio' }, ana.cookie)).json.dados; assert.equal(a.zona, 'Lisboa'); assert.equal((await m.pedir('GET', `/zona/avisos/${a.id}`, undefined, rui.cookie)).estado, 404);
  await m.recolher([...base, an('n1', { distrito: 'Lisboa' })], hoje()); await tratarAvisos(m.ctx); const [n] = await m.sino(ana, 'mercado-aviso'); assert.deepEqual([n.dados.zona, n.dados.total, n.loja], ['Lisboa', 1, null]); assert.equal(m.pedidos.length, 0);
  assert.equal((await m.pedir('PATCH', '/conta/preferencias', { resumo: true }, ana.cookie)).estado, 403); await tratarResumos(m.ctx); assert.equal((await m.sino(ana, 'resumo-semanal')).length, 0);
});
test('cada aviso guarda o preço e o número de anúncios de cada dia, sem contar com o preço máximo', async () => {
  const m = await montar(), ana = await m.conta('ana'), base = varios(6, 'a'), depoisDe = [...base, an('b1', { preco: 30_000 }), an('l1', { distrito: 'Lisboa' })]; await m.recolher(base, ha(5)); await m.recolher(depoisDe, ha(3));
  const criar = async (o: object = {}) => (await m.pedir('POST', '/zona/avisos', { marca: 'Renault', modelo: 'clio', ...o }, ana.cookie)).json.dados[0].id as string, ver = async (id: string) => (await m.pedir('GET', `/zona/avisos/${id}`, undefined, ana.cookie)).json.dados.evolucao;
  const id = await criar({ precoMax: 10_000 }), todo = [{ dia: ha(5), mediana: 9000, anuncios: 6 }, { dia: ha(3), mediana: 9000, anuncios: 7 }]; assert.deepEqual(await ver(id), todo, 'ao criar, já traz os dias que se recolheram');
  assert.deepEqual((await ver(await criar({ anoMin: 2020 }))).map((d: any) => [d.mediana, d.anuncios]), [[null, 0], [null, 0]], 'um dia sem anúncios também se diz'); assert.deepEqual((await ver(await criar({ zona: 'Lisboa' }))).map((d: any) => [d.mediana, d.anuncios]), [[null, 0], [null, 1]]);
  await m.recolher(depoisDe.map(a => ({ ...a, preco: 8000 })), hoje()); await tratarAvisos(m.ctx); await tratarAvisos(m.ctx); const depois = await ver(id); assert.deepEqual(depois.slice(0, 2), todo); assert.deepEqual([depois.length, depois[2].dia, depois[2].mediana], [3, hoje(), 8000]);
  await m.pedir('DELETE', `/zona/avisos/${id}`, undefined, ana.cookie); assert.equal((await m.db.query('select count(*)::int n from mercado_valor where aviso_id = $1', [id])).rows[0].n, 0);
});
test('um aviso só fala de anúncios novos que correspondem, uma vez por dia', async () => {
  const m = await montar(), gil = await m.gerente('gil', await m.lojista('dono')), base = varios(5, 'a'); await m.recolher(base, ha(3)); await m.recolher([...base, an('b1')], ha(1));
  const [a] = (await m.pedir('POST', '/zona/avisos', { marca: 'Renault', modelo: 'clio', anoMin: 2017, precoMax: 9500, combustivel: 'diesel' }, gil.cookie)).json.dados; assert.equal(a.novos, 1, 'ao criar, mostra os dos últimos dias');
  await tratarAvisos(m.ctx); assert.equal((await m.sino(gil, 'mercado-aviso')).length, 0, 'os que já lá estavam não dão aviso');
  const novos = [an('c1', { preco: 8000 }), an('c2', { preco: 9400 }), an('c3', { preco: 9900 }), an('c4', { ano: 2010 }), an('c5', { distrito: 'Lisboa' }), an('c6', { combustivel: 'gasolina' })]; await m.recolher([...base, an('b1'), ...novos], hoje());
  await tratarAvisos(m.ctx); await tratarAvisos(m.ctx); const avisos = await m.sino(gil, 'mercado-aviso'); assert.equal(avisos.length, 1); assert.deepEqual(avisos[0].dados, { aviso: a.id, carro: 'Renault Clio', zona: 'Porto', total: 2, precoDe: 8000, precoAte: 9400 }); assert.equal(m.pedidos.length, 0, 'não segue por email');
  await tratarAvisos(m.ctx, somarDias(hoje(), 1)); assert.equal((await m.sino(gil, 'mercado-aviso')).length, 1, 'no dia seguinte, os mesmos já não são novos');
  const { anuncios } = (await m.pedir('GET', `/zona/avisos/${a.id}`, undefined, gil.cookie)).json.dados; assert.deepEqual(anuncios.map((x: any) => x.url.split('/').at(-1)).sort(), ['b1', 'c1', 'c2']);
  // Quem deixa de gerir a loja deixa de receber.
  await m.recolher([...base, ...novos, an('d1')], hoje()); await m.db.query('update conta set suspensa_em = now() where id = $1', [gil.id]); await tratarAvisos(m.ctx, somarDias(hoje(), 2)); assert.equal((await m.db.query("select count(*)::int n from notificacao where tipo = 'mercado-aviso'")).rows[0].n, 1);
});
test('o resumo da semana segue uma vez, a quem o quer, e só com alguma coisa para dizer', async () => {
  const m = await montar(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), rita = await m.vendedor('rita', dono), ana = await m.conta('ana'), vazia = await m.lojista('vazia'); await m.recolher(varios(9, 'a'), hoje());
  const preferir = (resumo: unknown, c: { cookie: string }) => m.pedir('PATCH', '/conta/preferencias', { resumo }, c.cookie);
  assert.deepEqual((await m.pedir('GET', '/conta/preferencias', undefined, dono.cookie)).json.dados, { stands: null, resumo: true, pedidos: true }); for (const c of [rita, ana]) assert.equal((await preferir(false, c)).estado, 403); assert.equal((await preferir('sim', gil)).estado, 400); assert.equal((await preferir(false, gil)).json.dados.resumo, false);
  for (const [dias, anunciado] of [[40, 9900], [3, 8000], [70, null]] as const) await m.pedir('POST', '/garagem', { marca: 'renault', modelo: 'clio', ano: 2018, km: 82_000, loja: { entradaEm: ha(dias), anunciado } }, dono.cookie);
  await tratarResumos(m.ctx); await tratarResumos(m.ctx); const r = await m.sino(dono, 'resumo-semanal'); assert.equal(r.length, 1); for (const c of [gil, rita, vazia]) assert.equal((await m.sino(c, 'resumo-semanal')).length, 0);
  const d = r[0].dados; assert.deepEqual([d.zona, d.parados.total, d.parados.carros.map((c: any) => c.dias), d.acima.total, d.acima.carros[0].anunciado, d.depressa], ['Porto', 2, [70, 40], 1, 9900, []]);
  assert.equal(m.pedidos.length, 1); await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as never); } } })(m.pedidos[0]!, false);
  const { texto, assunto } = m.emails.at(-1)!; assert.match(assunto, /Resumo da semana: Auto dono/); assert.match(texto, /\/painel\/mercado/); assert.match(texto, /9\.900/); assert.doesNotMatch(texto, /vendidos|aconselh|deve /i);
  await tratarResumos(m.ctx, somarDias(hoje(), 7)); assert.equal((await m.sino(dono, 'resumo-semanal')).length, 2);
});
