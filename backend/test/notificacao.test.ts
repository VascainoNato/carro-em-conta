import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { comContas } from './apoio/contas.ts';

type M = Awaited<ReturnType<typeof comContas>>;
const sino = async (m: M, cookie: string) => { const { json } = await m.pedir('GET', '/notificacoes', undefined, cookie); return { lista: json.dados as any[], porLer: json.meta.porLer as number }; };
const funcao = (m: M, dono: { cookie: string }, id: string, f: string) => m.pedir('PUT', `/loja/colaboradores/${id}/funcao`, { funcao: f }, dono.cookie);

test('sino: sem sessão não abre, e o particular tem o seu, vazio', async () => {
  const m = await comContas(), ana = await m.conta('ana');
  for (const [metodo, caminho] of [['GET', ''], ['PUT', '/lidas']] as const) assert.equal((await m.pedir(metodo, `/notificacoes${caminho}`, metodo === 'PUT' ? { ate: 1 } : undefined)).estado, 401);
  assert.deepEqual(await sino(m, ana.cookie), { lista: [], porLer: 0 });
});
test('convite aceite: avisa o dono e quem convidou, e mais ninguém', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), eva = await m.gerente('eva', dono);
  const rita = await m.vendedor('rita', gil);
  const doGil = await sino(m, gil.cookie);
  assert.deepEqual(doGil.lista.map(n => [n.tipo, n.pessoa, n.loja, n.dados.funcao, n.lida]), [['convite-aceite', 'rita', 'Auto dono', 'vendedor', false]]);
  assert.deepEqual((await sino(m, dono.cookie)).lista.map(n => [n.pessoa, n.dados.funcao]), [['rita', 'vendedor'], ['eva', 'gerente'], ['gil', 'gerente']]);
  assert.deepEqual([(await sino(m, eva.cookie)).lista, (await sino(m, rita.cookie)).lista], [[], []]);
  // O nome lê-se da conta: muda com ela, e o aviso sai quando ela é apagada.
  await m.pedir('PATCH', '/conta', { nome: 'Rita Sousa' }, rita.cookie); assert.equal((await sino(m, gil.cookie)).lista[0].pessoa, 'Rita Sousa');
  await m.pedir('DELETE', '/conta', undefined, rita.cookie); assert.deepEqual(await sino(m, gil.cookie), { lista: [], porLer: 0 });
});
test('mudar a função avisa a pessoa no sino e por email; repetir a mesma não avisa', async () => {
  const pedidos: number[] = [], m = await comContas({ fila: { abrir: async () => async () => {}, abrirEmails: async () => async () => {}, abrirAvisos: async () => async (_t, id) => { pedidos.push(id); } } }), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  await funcao(m, dono, rita.id, 'gerente'); await funcao(m, dono, rita.id, 'gerente');
  const { lista, porLer } = await sino(m, rita.cookie);
  assert.deepEqual([lista.map(n => [n.tipo, n.pessoa, n.dados.funcao]), porLer, pedidos], [[['funcao', 'dono', 'gerente']], 1, [lista[0].id]]);
});
test('se o email não puder ficar na fila, a função não muda e ninguém é avisado', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await comContas({ fila: { abrir: async () => async () => {}, abrirEmails: async () => async () => {}, abrirAvisos: async () => async () => { throw new Error('sem fila'); } } }), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  assert.equal((await funcao(m, dono, rita.id, 'gerente')).estado, 500);
  assert.deepEqual([(await m.db.query('select tipo from conta where id = $1', [rita.id])).rows[0].tipo, await sino(m, rita.cookie)], ['vendedor', { lista: [], porLer: 0 }]);
});
test('marcar como lido: só até ao que se viu, e só os próprios', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  await funcao(m, dono, rita.id, 'gerente'); await funcao(m, dono, rita.id, 'vendedor');
  const antes = await sino(m, rita.cookie), doDono = (await sino(m, dono.cookie)).porLer; assert.equal(antes.porLer, 2);
  await m.pedir('PUT', '/notificacoes/lidas', { ate: antes.lista[1].id }, rita.cookie);
  const depois = await sino(m, rita.cookie); assert.deepEqual([depois.porLer, depois.lista.map(n => n.lida)], [1, [false, true]]);
  await m.pedir('PUT', '/notificacoes/lidas', { ate: 999_999 }, rita.cookie);
  assert.deepEqual([(await sino(m, rita.cookie)).porLer, (await sino(m, dono.cookie)).porLer], [0, doDono]);
  assert.equal((await m.pedir('PUT', '/notificacoes/lidas', { ate: 'x' }, rita.cookie)).estado, 400);
});
test('o sino mostra os 20 mais recentes, e ao fim de 90 dias são apagados', async () => {
  const m = await comContas(), ana = await m.conta('ana');
  await m.db.query(`insert into notificacao (conta_id, tipo, dados) select $1, 'funcao', '{"funcao":"gerente"}' from generate_series(1, 25)`, [ana.id]);
  const { lista, porLer } = await sino(m, ana.cookie); assert.deepEqual([lista.length, porLer, lista[0].id > lista[19].id], [20, 25, true]);
  await m.db.query(`update notificacao set criada_em = now() - interval '91 days' where id <> $1`, [lista[0].id]); await limparExpirados(m.db);
  assert.deepEqual((await sino(m, ana.cookie)).lista.map(n => n.id), [lista[0].id]);
});
test('tempo real: quem está ligado sabe logo, e o recado não traz os dados', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), recados: any[] = [];
  const ws = new WebSocket(`${m.base.replace('http', 'ws')}/chat/ligacao`, { headers: { cookie: rita.cookie, origin: m.siteUrl } });
  await new Promise((r, x) => { ws.once('open', r); ws.once('error', x); });
  const chegou = new Promise<void>(r => ws.on('message', d => { const e = JSON.parse(String(d)); if (e.tipo === 'notificacao') { recados.push(e); r(); } }));
  await funcao(m, dono, rita.id, 'gerente'); await chegou; ws.close();
  assert.deepEqual(recados, [{ tipo: 'notificacao', assunto: 'funcao' }]);
});

test('eliminar: um, ou todos até ao que se viu, e só os próprios', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  for (const f of ['gerente', 'vendedor', 'gerente']) await funcao(m, dono, rita.id, f);
  const [c, b, a] = (await sino(m, rita.cookie)).lista, doDono = (await sino(m, dono.cookie)).lista, ids = async () => (await sino(m, rita.cookie)).lista.map(n => n.id), apagar = (q: string, cookie: string) => m.pedir('DELETE', `/notificacoes${q}`, undefined, cookie);
  await apagar(`/${b.id}`, dono.cookie); await apagar('?ate=999999', dono.cookie); assert.deepEqual([await ids(), (await sino(m, dono.cookie)).lista.length, doDono.length], [[c.id, b.id, a.id], 0, 1]);
  assert.equal((await apagar(`/${b.id}`, rita.cookie)).estado, 200); assert.deepEqual(await ids(), [c.id, a.id]);
  await apagar(`?ate=${a.id}`, rita.cookie); assert.deepEqual([await ids(), (await sino(m, rita.cookie)).porLer], [[c.id], 1]);
  // Sem dizer até onde, não se elimina nada.
  for (const q of ['', '?ate=x', '/x']) assert.equal((await apagar(q, rita.cookie)).estado, 400);
  assert.equal((await apagar('?ate=1', '')).estado, 401); assert.deepEqual(await ids(), [c.id]);
});
test('mensagens: um aviso por conversa com o total, que sai ao ler ou ao apagar a mensagem', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), rui = await m.vendedor('rui', dono);
  const das = async (p: { cookie: string }) => (await sino(m, p.cookie)).lista.filter(n => n.tipo === 'mensagem'), resumo = async (p: { cookie: string }) => (await das(p)).map(n => [n.pessoa, n.dados.onde, n.dados.nome, n.dados.total, n.lida]);
  const conversa = (await m.pedir('POST', '/chat/conversas/direta', { pessoa: dono.id }, rita.cookie)).json.dados.id;
  const escrever = async (p: { cookie: string }, c: string, texto: string) => (await m.pedir('POST', `/chat/conversas/${c}/mensagens`, { chave: randomUUID(), texto }, p.cookie)).json.dados.id as number;
  await escrever(rita, conversa, 'Segredo'); await m.pedir('PUT', '/notificacoes/lidas', { ate: 999_999 }, dono.cookie);
  const segunda = await escrever(rita, conversa, 'Outra');
  assert.deepEqual([await resumo(dono), await resumo(rita), await resumo(rui)], [[['rita', 'direta', null, 2, false]], [], []]);
  assert.ok(!JSON.stringify(await das(dono)).includes('Segredo'));
  await m.pedir('DELETE', `/chat/mensagens/${segunda}`, undefined, rita.cookie); assert.equal((await das(dono))[0].dados.total, 1);
  const grupo = (await m.pedir('POST', '/chat/conversas/grupo', { nome: 'Vendas', pessoas: [rita.id, rui.id] }, dono.cookie)).json.dados.id;
  await escrever(dono, grupo, 'Olá'); assert.deepEqual([await resumo(rita), await resumo(rui)], [[['dono', 'grupo', 'Vendas', 1, false]], [['dono', 'grupo', 'Vendas', 1, false]]]);
  await m.pedir('PUT', `/chat/conversas/${conversa}/lida`, { ate: 999_999 }, dono.cookie); assert.deepEqual([await resumo(dono), (await resumo(rita)).length], [[], 1]);
  // Quem sai do grupo deixa de ter o aviso dele.
  await m.pedir('PUT', `/chat/conversas/${grupo}/grupo`, { nome: 'Vendas', pessoas: [rui.id] }, dono.cookie); assert.deepEqual([(await resumo(rita)).length, (await resumo(rui)).length], [0, 1]);
});
test('duas mensagens ao mesmo tempo deixam um só aviso, e sem o aviso a mensagem segue', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  const conversa = (await m.pedir('POST', '/chat/conversas/direta', { pessoa: dono.id }, rita.cookie)).json.dados.id, escrever = () => m.pedir('POST', `/chat/conversas/${conversa}/mensagens`, { chave: randomUUID(), texto: 'x' }, rita.cookie);
  const das = async () => (await sino(m, dono.cookie)).lista.filter(n => n.tipo === 'mensagem').map(n => n.dados.total);
  await Promise.all([escrever(), escrever()]); assert.deepEqual(await das(), [2]);
  await m.db.query("alter table notificacao add constraint avaria check (tipo <> 'mensagem') not valid");
  assert.equal((await escrever()).estado, 200); assert.equal((await m.pedir('GET', `/chat/conversas/${conversa}/mensagens`, undefined, dono.cookie)).json.dados.length, 3);
});
