import test from 'node:test';
import assert from 'node:assert/strict';
import { lerEnv } from '../src/config/env.ts';
import { perguntarInteresse } from '../src/services/solicitacao.service.ts';
import { montar, NEGOCIO } from './apoio/solicitacoes.ts';

test('o pedido só segue depois de confirmar, e só diz o primeiro nome, sem preços nem contacto', async () => {
  const m = await montar(), id = await m.consultar(), antes = await m.opcoes(id);
  assert.deepEqual([antes.pode, antes.zona, antes.zonas.length, antes.solicitacao], [true, 'Porto', 20, null]);
  assert.equal((await m.enviar(id, ['Porto'], m.ana, false)).estado, 400); assert.equal((await m.enviar(id, ['Atlântida'])).estado, 400); assert.equal((await m.enviar(id, [])).estado, 400); assert.deepEqual(await m.sino(m.porto), []);
  const { estado, json: { dados: s } } = await m.enviar(id); assert.equal(estado, 200, JSON.stringify(s));
  assert.deepEqual([s.estado, s.stands, s.zonas, s.prazo, s.perguntar, s.consulta], ['aberta', 1, ['Porto'], '1-mes', false, id]); assert.equal((await m.opcoes(id)).solicitacao.id, s.id);
  assert.deepEqual([(await m.sino(m.braga)).length, (await m.sino(m.faro)).length], [0, 0]);
  const [n] = await m.sino(m.porto), e = await m.email(m.porEmail[0]!);
  assert.deepEqual([n.pessoa, n.dados], [null, { nome: 'ana', solicitacao: s.id, carro: 'Mini Cooper de 2009', marca: 'Mini', operacao: 'vender', concelho: 'Porto', prazo: '1-mes' }]); assert.equal(e.para, 'porto@exemplo.pt'); assert.equal(e.responderPara, undefined);
  for (const t of [JSON.stringify([n, s]), e.assunto, e.texto, e.html]) assert.doesNotMatch(t, /7\.?777|ana@|Flores|4050/i); assert.match(e.texto, /ana, de Porto, iniciou uma solicitação de venda/);
  assert.deepEqual((await m.sino(m.ana, 'solicitacao-enviada')).map(x => x.dados), [{ solicitacao: s.id, carro: 'Mini Cooper de 2009', operacao: 'vender', stands: 1, zonas: ['Porto'] }]);
});
test('chega a todos os stands das zonas escolhidas, e um stand pode atender outros distritos', async () => {
  const m = await montar(), quantos = async (q = '') => (await m.pedir('GET', `/solicitacoes/alcance${q}`, undefined, m.ana.cookie)).json.dados.stands;
  assert.deepEqual([await quantos(), await quantos('?zonas=Porto'), await quantos('?zonas=Porto,Faro'), await quantos('?zonas=Beja')], [3, 1, 2, 0]);
  await m.db.query("insert into loja_distrito values ($1, 'Braga'), ($1, 'Porto')", [m.braga.loja]); assert.equal(await quantos('?zonas=Porto'), 2);
  assert.equal((await m.enviar(await m.consultar())).json.dados.stands, 2); assert.equal((await m.sino(m.braga)).length, 1);
  // Sem nenhum stand na zona, o pedido fica aberto na mesma.
  assert.deepEqual([(await m.enviar(await m.consultar({ operacao: 'comprar' }), ['Beja'])).json.dados.stands, (await m.enviar(await m.consultar({ modelo: 'one' }), null)).json.dados.stands], [0, 3]);
});
test('um carro só tem uma solicitação de cada vez, mesmo com dois cliques, e há um limite por dia', async () => {
  const m = await montar(), id = await m.consultar(), dois = await Promise.all([m.enviar(id), m.enviar(id)]);
  assert.deepEqual(dois.map(r => r.estado).sort(), [200, 409]); assert.equal((await m.sino(m.porto)).length, 1);
  assert.equal((await m.enviar(await m.consultar({ km: 150_000 }))).json.erro.codigo, 'SOLICITACAO_ABERTA', 'outra consulta do mesmo carro');
  const s = dois.find(r => r.estado === 200)!.json.dados; assert.equal((await m.mudar(s.id, 'encerrada')).estado, 200);
  // Depois de encerrar pode pedir outra vez, mas o stand não recebe outro email.
  assert.equal((await m.enviar(id)).estado, 200); assert.deepEqual([(await m.sino(m.porto)).length, m.porEmail.length], [2, 1]);
  for (const modelo of ['one', 'cabrio', 'clubman']) assert.equal((await m.enviar(await m.consultar({ modelo }))).estado, 200);
  assert.equal((await m.enviar(await m.consultar({ modelo: 'countryman' }))).json.erro.codigo, 'LIMITE_ATINGIDO');
});
test('pausar, retomar e encerrar: a retomada chega aos stands novos e a encerrada não volta', async () => {
  const m = await montar(), { id } = (await m.enviar(await m.consultar())).json.dados;
  assert.equal((await m.mudar(id, 'pausada')).json.dados.estado, 'pausada'); await m.db.query("insert into loja_distrito values ($1, 'Porto')", [m.faro.loja]);
  assert.equal((await m.mudar(id, 'aberta')).json.dados.stands, 2); assert.deepEqual([(await m.sino(m.porto)).length, (await m.sino(m.faro)).length], [1, 1]);
  assert.equal((await m.mudar(id, 'encerrada')).json.dados.estado, 'encerrada'); assert.equal((await m.mudar(id, 'aberta')).json.erro.codigo, 'SOLICITACAO_MUDOU'); assert.equal((await m.mudar(id, 'apagada')).estado, 400);
  const lista = async (q = '') => (await m.pedir('GET', `/solicitacoes${q}`, undefined, m.ana.cookie)).json; await m.enviar(await m.consultar({ modelo: 'one' }));
  assert.deepEqual((await lista()).dados.map((s: any) => s.estado), ['aberta', 'encerrada']); assert.deepEqual([(await lista('?estado=encerrada')).meta.total, (await lista('?estado=pausada')).dados.length], [1, 0]);
  await m.db.query("update solicitacao set criada_em = '2026-03-10T23:30:00Z' where id = $1", [id]);
  const quantas = async (q: string) => (await lista(q)).meta.total;
  // Às 23h30 ainda é dia 10 em Lisboa: o último dia do intervalo conta inteiro.
  assert.deepEqual([await quantas('?dataMin=2026-03-10&dataMax=2026-03-10'), await quantas('?dataMax=2026-03-09'), await quantas('?dataMin=2026-03-11'), await quantas('?operacao=vender&estado=encerrada'), await quantas('?operacao=comprar')], [1, 0, 1, 1, 0]);
  for (const mau of ['?dataMin=2026-03-11&dataMax=2026-03-10', '?dataMin=ontem', '?operacao=trocar']) assert.equal((await m.pedir('GET', `/solicitacoes${mau}`, undefined, m.ana.cookie)).estado, 400, mau);
});
test('só o particular pede, só para as suas consultas e só com um prazo', async () => {
  const m = await montar(), rui = await m.conta('rui'), id = await m.consultar(), s = (await m.enviar(id)).json.dados;
  assert.equal((await m.pedir('GET', '/solicitacoes')).estado, 401); assert.equal((await m.pedir('GET', '/solicitacoes', undefined, m.porto.cookie)).estado, 403);
  assert.equal((await m.enviar(id, null, rui)).estado, 404); assert.equal((await m.mudar(s.id, 'encerrada', rui)).estado, 404); assert.equal((await m.pedir('POST', `/solicitacoes/${s.id}/manter`, undefined, rui.cookie)).estado, 404);
  assert.deepEqual((await m.pedir('GET', '/solicitacoes', undefined, rui.cookie)).json.dados, []);
  for (const mau of [await m.consultar({ modelo: 'one' }, { interesse: { intencao: 'valor', prazo: null } }), await m.consultar({}, { tipo: 'calculadora', interesse: null })]) { assert.equal((await m.opcoes(mau)).pode, false); assert.equal((await m.enviar(mau)).estado, 400); }
});
test('sem modelo escolhido também se pede, uma vez por marca, e o stand lê que são todos os modelos', async () => {
  const m = await montar(), id = await m.consultar({ modelo: null }), antes = await m.opcoes(id); assert.deepEqual([antes.pode, antes.faltaIntencao], [true, false]);
  const r = await m.enviar(id); assert.equal(r.estado, 200, JSON.stringify(r.json)); assert.equal(r.json.dados.carro.modelo, null); assert.equal((await m.sino(m.porto))[0].dados.carro, 'Mini (todos os modelos) de 2009');
  assert.equal((await m.enviar(await m.consultar({ modelo: null, km: 90_000 }))).json.erro.codigo, 'SOLICITACAO_ABERTA'); assert.equal((await m.enviar(await m.consultar())).estado, 200, 'com modelo é outro pedido');
});
test('quem ainda não disse o que pretende fica a saber que só falta isso', async () => {
  const m = await montar(), id = await m.consultar({ modelo: null }, { interesse: null }), o = await m.opcoes(id); assert.deepEqual([o.pode, o.faltaIntencao], [false, true]); assert.equal((await m.enviar(id)).estado, 400);
  await m.pedir('PUT', `/conta/consultas/${id}/interesse`, NEGOCIO, m.ana.cookie); assert.equal((await m.opcoes(id)).pode, true); assert.equal((await m.opcoes(await m.consultar({}, { tipo: 'calculadora', interesse: null }))).faltaIntencao, false);
});
test('quem escolheu nunca não pode pedir, e "sempre" passou a perguntar', async () => {
  const m = await montar(), id = await m.consultar(), preferir = (p: object, c = m.ana) => m.pedir('PATCH', '/conta/preferencias', p, c.cookie);
  await m.db.query("update conta set partilha_stands = 'sempre' where id = $1", [m.ana.id]); assert.deepEqual((await m.pedir('GET', '/conta/preferencias', undefined, m.ana.cookie)).json.dados, { stands: 'perguntar', resumo: null, pedidos: null });
  assert.equal((await preferir({ stands: 'sempre' })).estado, 400); assert.equal((await preferir({ stands: 'nunca' })).json.dados.stands, 'nunca'); assert.ok((await m.db.query('select partilha_stands_em d from conta where id = $1', [m.ana.id])).rows[0].d);
  assert.deepEqual([(await m.opcoes(id)).pode, (await m.opcoes(id)).faltaIntencao], [false, false]); assert.equal((await m.enviar(id)).estado, 403); assert.equal((await preferir({ stands: 'nunca' }, m.porto)).estado, 403); assert.equal((await preferir({ pedidos: false })).estado, 403);
  // O stand pode ficar só com o aviso no site.
  await preferir({ stands: 'perguntar' }); assert.equal((await preferir({ pedidos: false }, m.porto)).json.dados.pedidos, false); await m.enviar(id); assert.deepEqual([(await m.sino(m.porto)).length, m.porEmail.length], [1, 0]);
});
test('o gerente também é avisado, e o vendedor não', async () => {
  const m = await montar(), gil = await m.gerente('gil', m.porto), vera = await m.vendedor('vera', m.porto); await m.enviar(await m.consultar());
  assert.deepEqual([(await m.sino(gil)).length, (await m.sino(vera)).length, (await m.sino(m.porto)).length], [1, 0, 1]);
});
test('ao fim de 60 dias pergunta-se uma vez, e nada se encerra sozinho', async () => {
  const m = await montar(), { id } = (await m.enviar(await m.consultar())).json.dados, ctx = { db: m.db, fila: m.fila, avisos: { enviar: () => {} } }, ver = async () => (await m.pedir('GET', '/solicitacoes', undefined, m.ana.cookie)).json.dados[0];
  await perguntarInteresse(ctx); assert.equal((await m.sino(m.ana, 'solicitacao-pergunta')).length, 0);
  await m.db.query("update solicitacao set confirmada_em = now() - interval '61 days'"); await perguntarInteresse(ctx); await perguntarInteresse(ctx);
  assert.equal((await m.sino(m.ana, 'solicitacao-pergunta')).length, 1); assert.deepEqual([(await ver()).perguntar, (await ver()).estado], [true, 'aberta']); assert.match((await m.email(m.porEmail.at(-1)!)).assunto, /Ainda quer vender\? Mini Cooper/);
  assert.equal((await m.pedir('POST', `/solicitacoes/${id}/manter`, undefined, m.ana.cookie)).json.dados.perguntar, false);
});
test('com um pedido por encerrar não se cancela a consulta nem se passa a profissional; apagar a conta apaga tudo', async () => {
  const m = await montar(), id = await m.consultar(), s = (await m.enviar(id)).json.dados, passar = () => m.pedir('PUT', '/conta/tipo', { tipo: 'lojista', nomeStand: 'Auto Ana', nif: '503504564' }, m.ana.cookie);
  assert.equal((await m.pedir('DELETE', `/conta/consultas/${id}`, undefined, m.ana.cookie)).json.erro.codigo, 'SOLICITACAO_ABERTA'); assert.equal((await passar()).json.erro.codigo, 'SOLICITACAO_ABERTA');
  const valor = () => m.pedir('PUT', `/conta/consultas/${id}/interesse`, { intencao: 'valor', prazo: null }, m.ana.cookie); assert.equal((await valor()).estado, 409);
  await m.pedir('PUT', `/conta/consultas/${id}/interesse`, { intencao: 'negocio', prazo: 'imediato' }, m.ana.cookie); assert.equal((await m.opcoes(id)).solicitacao.prazo, 'imediato', 'o prazo é sempre o de agora');
  await m.mudar(s.id, 'encerrada'); assert.equal((await valor()).estado, 200); assert.equal((await m.pedir('DELETE', `/conta/consultas/${id}`, undefined, m.ana.cookie)).estado, 200);
  await m.enviar(await m.consultar({ modelo: 'one' })); assert.equal((await m.sino(m.porto)).length, 2); assert.equal((await m.pedir('DELETE', '/conta', undefined, m.ana.cookie)).estado, 200);
  assert.deepEqual(await m.sino(m.porto), []); for (const t of ['solicitacao', 'atendimento']) assert.equal((await m.db.query(`select count(*)::int n from ${t}`)).rows[0].n, 0);
});
test('fora deste computador, os pedidos estão fechados até os ligarem', async () => {
  const m = await montar({ partilhaStands: false }), id = await m.consultar(); assert.equal((await m.opcoes(id)).pode, false); assert.equal((await m.enviar(id)).estado, 403);
  assert.equal((await m.pedir('GET', '/conta/preferencias', undefined, m.ana.cookie)).json.dados.stands, null);
  const env = { DATABASE_URL: 'postgres://x:segura@bd.exemplo.pt/x', SITE_URL: 'https://tabelauto.pt', SMTP_URL: 'smtp://x', CORREIO_DE: 'a@b.pt', RECUPERACAO_PARA: 'a@b.pt', CODIGO_SEGREDO: 's'.repeat(32), PROXY_INDICA_IP: 'sim' };
  assert.deepEqual([lerEnv({ ...env, PARTILHA_STANDS: '' }).PARTILHA_STANDS, lerEnv({ ...env, PARTILHA_STANDS: 'sim' }).PARTILHA_STANDS], [undefined, 'sim']); assert.throws(() => lerEnv({ ...env, PARTILHA_STANDS: 'talvez' }), /PARTILHA_STANDS/);
});
