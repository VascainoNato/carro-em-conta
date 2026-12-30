import test from 'node:test';
import assert from 'node:assert/strict';
import { montar } from './apoio/solicitacoes.ts';

type M = Awaited<ReturnType<typeof montar>>;
const ler = (m: M, quem: { cookie: string }, caminho = '') => m.pedir('GET', `/loja/solicitacoes${caminho}`, undefined, quem.cookie);
const lista = async (m: M, quem: { cookie: string }, filtros = '') => (await ler(m, quem, filtros)).json.dados as any[];
const responder = (m: M, quem: { cookie: string }, id: string, estado: string) => m.pedir('PATCH', `/loja/solicitacoes/${id}`, { estado }, quem.cookie);
const distritos = (m: M, quem: { cookie: string }, zonas: string[]) => m.pedir('PUT', '/loja/solicitacoes/distritos', { zonas }, quem.cookie);

test('a loja vê o veículo, o concelho, o prazo e o primeiro nome, e nunca o resto', async () => {
  const m = await montar(); await m.db.query("update conta set nome = 'Ana Sobrenome' where id = $1", [m.ana.id]); const { json: { dados: s } } = await m.enviar(await m.consultar()), { json } = await ler(m, m.porto);
  assert.deepEqual(json.meta.total, 1);
  const linha = { id: s.id, operacao: 'vender', carro: s.carro, prazo: '1-mes', criadaEm: s.criadaEm, estado: 'enviada', grupo: 'enviada', aberto: true, nome: 'Ana', concelho: { codigo: '1312', nome: 'Porto', zona: 'Porto' }, local: null, distancia: 0, espera: { dias: 0, nivel: 'recente' } };
  assert.deepEqual(json.dados, [linha]);
  const mapa = (await ler(m, m.porto, '/mapa')).json.dados, um = (await ler(m, m.porto, `/${s.id}`)).json.dados;
  assert.deepEqual([mapa.loja, mapa.distritos, mapa.total, mapa.concelhos, mapa.pontos, mapa.marcas, mapa.zonas.length], [{ concelho: '1312', zona: 'Porto' }, ['Porto'], 1, [{ codigo: '1312', pedidos: 1 }], [linha], ['Mini'], 20]);
  for (const t of [json, mapa, um]) assert.doesNotMatch(JSON.stringify(t), new RegExp(`7\\.?777|Sobrenome|ana@|Flores|4050|${m.ana.id}`, 'i'));
});
test('só quem gere os pedidos entra, e cada loja só abre os seus', async () => {
  const m = await montar(), gil = await m.gerente('gil', m.porto), vera = await m.vendedor('vera', m.porto), { json: { dados: s } } = await m.enviar(await m.consultar());
  assert.equal((await lista(m, gil)).length, 1);
  for (const quem of [vera, m.ana]) { assert.equal((await ler(m, quem)).estado, 403); assert.equal((await ler(m, quem, '/mapa')).estado, 403); assert.equal((await responder(m, quem, s.id, 'ignorada')).estado, 403); assert.equal((await distritos(m, quem, ['Faro'])).estado, 403); }
  assert.equal((await ler(m, { cookie: '' })).estado, 401);
  assert.deepEqual(await lista(m, m.braga), []); assert.equal((await ler(m, m.braga, `/${s.id}`)).estado, 404); assert.equal((await responder(m, m.braga, s.id, 'ignorada')).estado, 404); assert.equal((await ler(m, m.porto, '/nada')).estado, 400);
});
test('não atender tira da lista sem avisar ninguém, e pode voltar atrás', async () => {
  const m = await montar(), { json: { dados: s } } = await m.enviar(await m.consultar()), avisos = async () => (await m.pedir('GET', '/notificacoes', undefined, m.ana.cookie)).json.dados.length, antes = await avisos();
  assert.equal((await responder(m, m.porto, s.id, 'aceite-por-mim')).estado, 400);
  assert.equal((await responder(m, m.porto, s.id, 'ignorada')).json.dados.estado, 'ignorada'); assert.deepEqual(await lista(m, m.porto), []); assert.equal((await ler(m, m.porto, '/mapa')).json.dados.total, 0);
  assert.equal((await lista(m, m.porto, '?estado=ignorada')).length, 1); assert.equal(await avisos(), antes);
  assert.deepEqual((await m.pedir('GET', '/solicitacoes', undefined, m.ana.cookie)).json.dados.map((x: any) => [x.estado, x.stands]), [['aberta', 1]]);
  await responder(m, m.porto, s.id, 'enviada'); assert.equal((await lista(m, m.porto)).length, 1);
});
test('os distritos que atende mudam o que recebe, incluindo os pedidos que já lá estavam', async () => {
  const m = await montar(), { json: { dados: s } } = await m.enviar(await m.consultar()); assert.deepEqual(await lista(m, m.faro), []);
  for (const zonas of [[], ['Atlântida']]) assert.equal((await distritos(m, m.faro, zonas)).estado, 400);
  assert.deepEqual((await distritos(m, m.faro, ['Porto', 'Faro', 'Porto'])).json.dados.distritos, ['Porto', 'Faro']); const [p] = await lista(m, m.faro); assert.equal(p.id, s.id); assert.ok(p.distancia > 400 && p.distancia < 500, String(p.distancia));
  assert.deepEqual((await ler(m, m.faro, '/mapa')).json.dados.distritos, ['Faro', 'Porto']);
  await distritos(m, m.faro, ['Faro']); assert.deepEqual(await lista(m, m.faro), []); assert.equal((await ler(m, m.faro, `/${s.id}`)).estado, 404);
});
test('pausada ou encerrada, a loja deixa de a ver', async () => {
  const m = await montar(), { json: { dados: s } } = await m.enviar(await m.consultar()); await m.mudar(s.id, 'pausada');
  assert.deepEqual(await lista(m, m.porto), []); assert.equal((await ler(m, m.porto, `/${s.id}`)).estado, 404); await m.mudar(s.id, 'aberta'); assert.equal((await lista(m, m.porto)).length, 1); await m.mudar(s.id, 'encerrada'); assert.equal((await responder(m, m.porto, s.id, 'ignorada')).estado, 404);
});
test('os filtros valem para a lista e para o mapa', async () => {
  const m = await montar(); await m.enviar(await m.consultar(), null); await m.enviar(await m.consultar({ operacao: 'comprar' }), null);
  const conta = async (quem: { cookie: string }, f: string) => { const l = await ler(m, quem, `?${f}`), c = (await ler(m, quem, `/mapa?${f}`)).json.dados; assert.equal(l.json.meta.total, c.total, f); return c.total as number; };
  assert.deepEqual([await conta(m.faro, ''), await conta(m.faro, 'operacao=comprar'), await conta(m.faro, 'prazo=1-mes'), await conta(m.faro, 'prazo=imediato'), await conta(m.faro, 'marca=mini'), await conta(m.faro, 'marca=Fiat')], [2, 1, 2, 0, 2, 0]);
  assert.deepEqual([await conta(m.faro, 'distancia=200'), await conta(m.braga, 'distancia=100')], [0, 2]); assert.deepEqual((await ler(m, m.faro, '/mapa?marca=Fiat')).json.dados.marcas, ['Mini']);
  assert.deepEqual([(await lista(m, m.faro, '?zona=Porto')).length, (await lista(m, m.faro, '?zona=Faro')).length, (await lista(m, m.faro, '?concelho=1312')).length, (await lista(m, m.faro, '?concelho=1301')).length], [2, 0, 2, 0]);
  for (const [f, n] of [['anoMin=2009&anoMax=2009', 2], ['anoMin=2010', 0], ['anoMax=2008', 0], ['kmMin=200000&kmMax=210000', 2], ['kmMax=100000', 0], ['dataMax=2020-01-01', 0], ['dataMin=2020-01-01', 2], ['dataMin=2020-01-01&operacao=comprar&anoMin=2005&prazo=1-mes', 1]] as const) assert.equal(await conta(m.faro, f), n, f);
  for (const f of ['anoMin=2010&anoMax=2000', 'dataMin=ontem', 'estado=enviada,nada', 'estado=', 'distancia=33', 'zona=Marte', 'concelho=x', 'porPagina=7', 'prazo=ontem']) assert.equal((await ler(m, m.faro, `?${f}`)).estado, 400, f);
});
test('os que terminaram só aparecem se se pedir, e sem nome, ponto nem janela', async () => {
  const m = await montar({ moradas: { procurar: async () => null, centroDe: async () => [41.15, -8.61] } }), { json: { dados: s } } = await m.enviar(await m.consultar()), antes = (await lista(m, m.porto))[0];
  assert.deepEqual([antes.local, antes.nome], [{ ponto: [-8.61, 41.15], precisao: 'zona' }, 'ana']); assert.equal((await m.sino(m.porto))[0].dados.nome, 'ana');
  await m.mudar(s.id, 'encerrada'); assert.deepEqual(await lista(m, m.porto), []); const [p] = await lista(m, m.porto, '?estado=encerrada,concluida');
  assert.deepEqual([p.id, p.grupo, p.aberto, p.nome, p.local, p.espera, p.concelho.nome], [s.id, 'encerrada', false, null, null, null, 'Porto']); assert.equal((await ler(m, m.porto, `/${s.id}`)).estado, 404); assert.equal((await m.sino(m.porto))[0].dados.nome, undefined);
  assert.deepEqual((await ler(m, m.porto, '/mapa?estado=encerrada')).json.dados.concelhos, [{ codigo: '1312', pedidos: 1 }]); assert.deepEqual(await lista(m, m.braga, '?estado=encerrada'), []);
});
test('um pedido de antes desta autorização mostra só o concelho, sem o nome', async () => {
  const m = await montar({ moradas: { procurar: async () => null, centroDe: async () => [41.15, -8.61] } }), { json: { dados: s } } = await m.enviar(await m.consultar());
  await m.db.query('update solicitacao set precisao = null, latitude = null, longitude = null where id = $1', [s.id]); const [p] = await lista(m, m.porto); assert.deepEqual([p.nome, p.local, p.concelho.nome], [null, null, 'Porto']);
  await m.mudar(s.id, 'pausada'); await m.db.query('delete from atendimento where solicitacao_id = $1', [s.id]); await m.mudar(s.id, 'aberta'); assert.equal((await m.sino(m.porto))[0].dados.nome, undefined);
});
test('a cor muda aos 2 e aos 5 dias, conta desde que chegou à loja e para quando ela aceita', async () => {
  const m = await montar(), { json: { dados: s } } = await m.enviar(await m.consultar()), ver = async (dias: number) => { await m.db.query('update atendimento set criado_em = now() - make_interval(days => $2::int, mins => 5) where solicitacao_id = $1', [s.id, dias]); return (await lista(m, m.porto))[0].espera; };
  assert.deepEqual([await ver(1), await ver(2), await ver(4), await ver(5)], [{ dias: 1, nivel: 'recente' }, { dias: 2, nivel: 'atencao' }, { dias: 4, nivel: 'atencao' }, { dias: 5, nivel: 'urgente' }]);
  await m.pedir('POST', `/loja/solicitacoes/${s.id}/aceitar`, { responsavel: m.porto.id }, m.porto.cookie); const [p] = await lista(m, m.porto); assert.deepEqual([p.grupo, p.espera], ['tratar', null]);
});
