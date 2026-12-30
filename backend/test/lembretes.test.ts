import test from 'node:test';
import assert from 'node:assert/strict';
import { hoje, somarDias } from '../src/config/datas.ts';
import { LIGADOS } from '../src/config/lembretes.ts';
import { avisoDe, noAno, proximaInspecao, proximoIuc, proximoSeguro, proximosPrazos } from '../src/hooks/lembretes.hook.ts';
import { tratarGaragens } from '../src/services/garagem.service.ts';
import { criarEnvioAviso } from '../src/services/notificacao.service.ts';
import type { EscalaoIuc } from '../src/types/lembrete.types.ts';
import { comContas, SEM_FILA } from './apoio/contas.ts';

/** Todos os prazos a partir de um dia, um a seguir ao outro. */
const seguidos = (quantos: number, dia: string, proximo: (hoje: string) => string | null) => Array.from({ length: quantos }).reduce<string[]>(l => [...l, proximo(l.length ? somarDias(l.at(-1)!, 1) : dia)!], []);

test('o IUC paga-se nos meses da lei, conforme o total do ano', () => {
  const de = (e: EscalaoIuc, n: number) => seguidos(n, '2026-12-29', d => proximoIuc(e, 2015, d));
  assert.deepEqual(de('ate-100', 3), ['2027-10-31', '2028-04-30', '2029-04-30']);
  assert.deepEqual(de('ate-500', 3), ['2027-10-31', '2028-04-30', '2028-10-31']);
  assert.deepEqual(de('mais-500', 6), ['2027-07-31', '2027-10-31', '2028-04-30', '2028-07-31', '2028-10-31', '2029-04-30']);
  assert.deepEqual(de('nao-sei', 6), de('mais-500', 6), 'quem não sabe é avisado em todos os meses possíveis');
  assert.equal(proximoIuc('ate-100', 2015, '2027-10-31'), '2027-10-31', 'o último dia ainda conta');
  assert.equal(proximoIuc('ate-100', 2027, '2027-02-01'), '2028-04-30', 'no ano da matrícula paga-se ao registar'); assert.equal(proximoIuc('ate-100', null, '2027-02-01'), '2027-10-31');
});
test('a inspeção é aos 4, 6 e 8 anos, e depois todos os anos', () => {
  assert.deepEqual(seguidos(6, '2026-12-29', d => proximaInspecao('2025-03-10', d)), ['2029-03-10', '2031-03-10', '2033-03-10', '2034-03-10', '2035-03-10', '2036-03-10']);
  assert.equal(proximaInspecao('2009-12-29', '2026-12-29'), '2026-12-29'); assert.equal(proximaInspecao('2009-12-28', '2026-12-29'), '2027-12-28');
  assert.equal(proximaInspecao('2020-02-29', '2025-01-01'), '2026-02-28'); assert.equal(noAno('2020-02-29', 2028), '2028-02-29');
});
test('o seguro renova todos os anos, e a data que a pessoa corrige vale mais do que a conta', () => {
  assert.deepEqual(['2027-05-01', '2027-05-02'].map(d => proximoSeguro('2027-05-01', d)), ['2027-05-01', '2028-05-01']);
  const p = (data: string | null, matricula: string | null = '2015-03-10') => proximosPrazos({ iuc: null, inspecao: { matricula, data }, seguro: '2027-02-01' }, 2015, '2026-12-29');
  assert.deepEqual(p(null), [{ tipo: 'seguro', dia: '2027-02-01' }, { tipo: 'inspecao', dia: '2027-03-10' }]); assert.equal(p('2027-01-20')[0]!.dia, '2027-01-20');
  assert.equal(p('2026-01-20')[1]!.dia, '2027-03-10', 'depois de passar, volta a conta'); assert.equal(p('2026-01-20', null).length, 1);
});
test('avisa 30 e 7 dias antes, e no seguro também 45', () => {
  const inspecao = { tipo: 'inspecao', dia: '2027-03-31' } as const, seguro = { ...inspecao, tipo: 'seguro' } as const, a = (p: typeof inspecao | typeof seguro, dias: number) => avisoDe(p, somarDias(p.dia, -dias));
  assert.deepEqual([31, 30, 8, 7, 0].map(d => a(inspecao, d)), [null, '2027-03-31:30', '2027-03-31:30', '2027-03-31:7', '2027-03-31:7']); assert.deepEqual([46, 45, 31, 30].map(d => a(seguro, d)), [null, '2027-03-31:45', '2027-03-31:45', '2027-03-31:30']);
});
test('uma regra desligada não dá prazos', t => {
  LIGADOS.seguro = false; t.after(() => { LIGADOS.seguro = true; });
  assert.deepEqual(proximosPrazos({ iuc: null, inspecao: null, seguro: '2027-02-01' }, 2015, '2026-12-29'), []);
});

const cooper = { marca: 'mini', modelo: 'cooper', ano: 2009, km: 206_000 }, NADA = { iuc: null, inspecao: null, seguro: null }, em = (n: number) => somarDias(hoje(), n);
async function montar() {
  const m = await comContas(), pedidos: number[] = [], ctx = { db: m.db, avisos: { enviar: () => {} }, fila: { ...SEM_FILA, abrirAvisos: async () => async (_: unknown, n: number) => { pedidos.push(n); } } };
  const sino = async (c: { cookie: string }) => ((await m.pedir('GET', '/notificacoes', undefined, c.cookie)).json.dados as any[]).filter(n => n.tipo === 'garagem-lembrete');
  const criar = async (c: { cookie: string }, o: object = {}) => (await m.pedir('POST', '/garagem', { ...cooper, ...o }, c.cookie)).json.dados, mudar = (c: { cookie: string }, id: string, corpo: object) => m.pedir('PUT', `/garagem/${id}/lembretes`, { ...NADA, ...corpo }, c.cookie);
  const email = async () => { await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as any); } } })(pedidos.at(-1)!, false); return m.emails.at(-1)!; };
  return { ...m, ctx, sino, criar, mudar, email };
}
test('o particular escolhe os lembretes do seu carro, e tirar todos apaga as datas', async () => {
  const m = await montar(), ana = await m.conta('ana'), rui = await m.conta('rui'), v = await m.criar(ana); assert.deepEqual(v.lembretes, { ...NADA, proximos: [], tipos: ['iuc', 'inspecao', 'seguro'] });
  const r = await m.mudar(ana, v.id, { iuc: 'ate-100', inspecao: { matricula: '2009-05-10' }, seguro: em(100) }); assert.equal(r.estado, 200, JSON.stringify(r.json));
  const l = r.json.dados.lembretes; assert.deepEqual([l.iuc, l.inspecao, l.seguro, l.proximos.length], ['ate-100', { matricula: '2009-05-10', data: null }, em(100), 3]); assert.ok(!('avisados' in l));
  assert.equal((await m.mudar(rui, v.id, { iuc: 'ate-100' })).estado, 404); assert.equal((await m.pedir('PUT', `/garagem/${v.id}/lembretes`, NADA)).estado, 401);
  const campo = async (c: object) => (await m.mudar(ana, v.id, c)).json.erro?.campos[0].campo;
  assert.deepEqual([await campo({ iuc: 'muito' }), await campo({ inspecao: {} }), await campo({ inspecao: { matricula: em(1) } }), await campo({ inspecao: { data: em(-1) } }), await campo({ seguro: em(-1) }), await campo({ seguro: '2027-02-31' })], ['iuc', 'inspecao.matricula', 'inspecao.matricula', 'inspecao.data', 'seguro', 'seguro']);
  assert.deepEqual((await m.mudar(ana, v.id, {})).json.dados.lembretes.proximos, []); assert.equal((await m.db.query('select count(*)::int n from viatura_lembrete')).rows[0].n, 0);
});
test('cada aviso dá-se uma vez, no site e por email, com todos os prazos do dia', async () => {
  const m = await montar(), ana = await m.conta('ana'), a = await m.criar(ana, { nome: 'Do pai' }), b = await m.criar(ana);
  await m.mudar(ana, a.id, { seguro: em(60) }); await m.mudar(ana, b.id, { inspecao: { data: em(45) } });
  const dia = async (n: number) => { await tratarGaragens(m.ctx, em(n)); await tratarGaragens(m.ctx, em(n)); return (await m.sino(ana)).length; };
  assert.equal(await dia(14), 0); assert.equal(await dia(15), 1, 'o seguro a 45 dias e a inspeção a 30, num aviso só');
  assert.deepEqual((await m.sino(ana))[0].dados, { total: 2, carros: [{ id: b.id, carro: 'mini Cooper de 2009', tipo: 'inspecao', dia: em(45) }, { id: a.id, carro: 'Do pai', tipo: 'seguro', dia: em(60) }] });
  const { texto } = await m.email(), escrita = (d: string) => d.split('-').reverse().join('/'); assert.match(texto, new RegExp(`por escrito à seguradora pelo menos 30 dias antes, até ${escrita(em(30))}`)); assert.match(texto, new RegExp(`inspeção até ${escrita(em(45))}`)); assert.doesNotMatch(texto, /aconselh|recomend|deve /);
  assert.equal(await dia(16), 1); assert.equal(await dia(30), 2); assert.equal(await dia(38), 3); assert.equal(await dia(53), 4);
  await m.mudar(ana, a.id, {}); assert.equal(await dia(60), 4);
});
test('quem escolhe um prazo que já está perto só recebe o aviso seguinte, e guardar outra vez não repete', async () => {
  const m = await montar(), ana = await m.conta('ana'), v = await m.criar(ana), total = async (n: number) => { await tratarGaragens(m.ctx, em(n)); return (await m.sino(ana)).length; };
  await m.mudar(ana, v.id, { seguro: em(20) }); assert.equal(await total(0), 0); assert.equal(await total(13), 1); await m.mudar(ana, v.id, { inspecao: { data: em(300) }, seguro: em(20) }); assert.equal(await total(13), 1, 'o seguro já foi avisado');
});
test('na loja, só quem gere o stock escolhe e recebe', async () => {
  const m = await montar(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), gil = await m.gerente('gil', dono), v = await m.criar(dono, { loja: { entradaEm: hoje() } });
  assert.equal((await m.mudar(rita, v.id, { seguro: em(50) })).estado, 403); assert.equal((await m.mudar(gil, v.id, { seguro: em(50) })).estado, 200);
  assert.equal((await m.pedir('GET', `/garagem/${v.id}`, undefined, rita.cookie)).json.dados.lembretes.proximos[0].dia, em(50));
  await tratarGaragens(m.ctx, em(5)); assert.deepEqual([(await m.sino(dono)).length, (await m.sino(gil)).length, (await m.sino(rita)).length], [1, 1, 0]);
});
