import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { fromPglite, type PgBoss } from 'pg-boss';
import { AVISO, criarBoss, criarFila, PDF, pedirPdf, prepararFila } from '../src/fila/fila.ts';
import { trabalhar } from '../src/fila/trabalhar.ts';
import { criarBilhete, lerBilhete } from '../src/hooks/bilhete.hook.ts';
import { emTransacao } from '../src/config/bd.ts';
import { criarEnvio } from '../src/services/envio.service.ts';
import { darFuncao } from '../src/services/loja.service.ts';
import type { Conta } from '../src/types/conta.types.ts';
import { comAvisos } from '../src/services/notificacao.service.ts';
import type { ContextoContas } from '../src/types/sessao.types.ts';
import type { QuemPede } from '../src/types/relatorio.types.ts';
import { comContas } from './apoio/contas.ts';

const SEGREDO = 's'.repeat(32), entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: null, reparacao: 0 };
const abertos: PgBoss[] = [];
after(() => Promise.all(abertos.map(b => b.stop({ graceful: false }))));

/** Uma conta com consultas, e um envio com o site e o correio falsos. "falhas" são os erros dos próximos emails. */
async function montar(falhas: object[] = []) {
  const m = await comContas(), ana = await m.conta('ana'), enviados: { para: string; pdf: string }[] = [], pedidos: QuemPede[] = [];
  const opcoes = {
    db: m.db, segredo: SEGREDO, correio: { enviar: async (e: any) => { const f = falhas.shift(); if (f) throw f; enviados.push({ para: e.para, pdf: e.anexos[0].dados.toString() }); } },
    relatorios: { proposta: async () => null, criar: async (id: string, quem: QuemPede) => { pedidos.push(quem); return { nome: 'x.pdf', titulo: 't', carro: 'c', dados: Buffer.from(id) }; } },
  };
  const consultar = async (km = 80000, calculadora = false) => (await m.pedir('POST', '/conta/consultas', { ...(calculadora && { tipo: 'calculadora' }), entrada: { ...entrada, km } }, ana.cookie)).json.dados as { id: string; numero: string };
  return { ...m, ana, enviados, pedidos, opcoes, consultar };
}
const UMA = { primeira: true, ultima: false };

test('o PDF vai para o email da conta, com um bilhete que só abre essa consulta', async () => {
  const m = await montar(), c = await m.consultar(), outra = await m.consultar(1), enviar = criarEnvio(m.opcoes);
  assert.deepEqual(await enviar(c.id, UMA), {}); assert.deepEqual(m.enviados, [{ para: 'ana@exemplo.pt', pdf: c.id }]);
  const { bilhete } = m.pedidos[0] as { bilhete: string };
  const com = async (caminho: string, metodo = 'GET', b = bilhete) => (await fetch(`${m.base}${caminho}`, { method: metodo, headers: { 'x-bilhete': b } })).status;
  assert.deepEqual([await com(`/conta/consultas/${c.id}`), await com('/conta')], [200, 200]);
  for (const [caminho, metodo] of [[`/conta/consultas/${outra.id}`], ['/conta/consultas'], ['/conta/partilhas'], ['/conta/consultas/resumo'], [`/conta/consultas/${c.id}`, 'DELETE'], ['/conta', 'DELETE'], [`/conta/consultas/${c.id}/acessos`]] as const) assert.equal(await com(caminho, metodo), 401, `${metodo ?? 'GET'} ${caminho}`);
  for (const b of ['', 'x', 'x.y', `${bilhete}x`, bilhete.replace('.', 'A.'), criarBilhete('z'.repeat(32), { consulta: c.id, conta: m.ana.id }), criarBilhete(SEGREDO, { consulta: c.id, conta: m.ana.id }, Date.now() - 301_000)]) assert.equal(await com('/conta', 'GET', b), 401, b.slice(0, 12));
  await m.pedir('DELETE', `/conta/consultas/${c.id}`, undefined, m.ana.cookie); assert.equal(await com(`/conta/consultas/${c.id}`), 409);
});
test('o bilhete acaba ao fim de cinco minutos', () => {
  const b = criarBilhete(SEGREDO, { consulta: 'c', conta: 'a' }, 0);
  assert.deepEqual(lerBilhete(SEGREDO, b, 299_999), { consulta: 'c', conta: 'a' }); assert.equal(lerBilhete(SEGREDO, b, 300_000), null);
});
test('não envia o que já não é para enviar, e a calculadora espera que a pessoa pare', async () => {
  const m = await montar(), a = await m.consultar(), calc = await m.consultar(5, true), enviar = criarEnvio(m.opcoes);
  await m.pedir('DELETE', `/conta/consultas/${a.id}`, undefined, m.ana.cookie); assert.deepEqual(await enviar(a.id, UMA), {}); assert.equal(m.pedidos.length, 0);
  const { falta } = await enviar(calc.id, UMA); assert.ok(falta! > 25 && falta! <= 30, String(falta)); assert.equal(m.enviados.length, 0);
  await m.db.query(`update consulta set feita_em = now() - interval '31 seconds'`); assert.deepEqual(await enviar(calc.id, UMA), {}); assert.equal(m.enviados.length, 1);
});
test('uma falha passageira volta para a fila sem o email da pessoa; um endereço recusado não', async t => {
  const registo = t.mock.method(console, 'error', () => {}), m = await montar([{ code: 'ETIMEDOUT', message: 'ana@exemplo.pt' }, { code: 'EENVELOPE', responseCode: 550 }]), c = await m.consultar(), enviar = criarEnvio(m.opcoes);
  await assert.rejects(enviar(c.id, UMA), (e: Error) => e.message === `${c.numero}: ETIMEDOUT` && !e.cause);
  assert.deepEqual(await enviar(c.id, UMA), {}); assert.equal(m.enviados.length, 0); assert.doesNotMatch(JSON.stringify(registo.mock.calls.map(x => x.arguments)), /exemplo/);
});
test('há um limite de PDF por hora para cada conta, e repetir uma falha não o gasta', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await montar(), c = await m.consultar(), enviar = criarEnvio(m.opcoes);
  await m.db.query('insert into envio (conta_id) select $1::uuid from generate_series(1, 59)', [m.ana.id]);
  await enviar(c.id, { primeira: false, ultima: false }); await enviar(c.id, UMA); await enviar(c.id, UMA); assert.equal(m.enviados.length, 2);
  await m.db.query(`update envio set feito_em = now() - interval '61 minutes'`); await enviar(c.id, UMA); assert.equal(m.enviados.length, 3);
});

const ate = async (certo: () => unknown) => { for (let i = 0; i < 150; i++) { if (await certo()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail('demorou demais'); };
test('a fila guarda o trabalho no banco, junta os repetidos, desfaz-se com a transação e tenta outra vez', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await montar([{ code: 'ETIMEDOUT' }]), pglite = { db: fromPglite(m.db as PGlite), backend: 'pglite' as const };
  const preparar = await criarBoss(m.db, 'preparar', pglite); await prepararFila(preparar); await prepararFila(preparar);
  await preparar.updateQueue(PDF, { retryDelay: 1, retryBackoff: false }); await preparar.stop({ graceful: false });
  // Quem põe o trabalho na fila pode acabar antes de haver quem o faça.
  const fila = criarFila(m.db, () => criarBoss(m.db, 'enviar', pglite)), a = await m.consultar(), b = await m.consultar(1);
  const pedir = await fila.abrir();
  for (let i = 0; i < 2; i++) await emTransacao(m.db, t2 => pedir(t2, { id: a.id, tipo: 'avaliacao' }));
  await assert.rejects(emTransacao(m.db, async t2 => { await pedir(t2, { id: b.id, tipo: 'avaliacao' }); throw new Error('desistiu'); }), /desistiu/);
  await fila.fechar();
  const trabalhos = async () => (await m.db.query(`select data, state, output::text from pgboss.job where name = 'pdf'`)).rows;
  assert.deepEqual((await trabalhos()).map(x => x.data), [{ consulta: a.id }], 'só o id, uma vez');
  // Dois trabalhadores ao mesmo tempo: cada PDF sai uma vez.
  for (let i = 0; i < 2; i++) { const w = await criarBoss(m.db, 'trabalhar', pglite); abertos.push(w); await trabalhar(w, { ...m.opcoes, siteUrl: m.siteUrl, ficheiros: { apagar: async () => {} } as any }, 0.5); }
  await ate(() => m.enviados.length); await pedirPdf(abertos[0]!, m.db, b.id, 0); await ate(() => m.enviados.length >= 2); await new Promise(r => setTimeout(r, 1200));
  assert.deepEqual(m.enviados.map(e => e.pdf), [a.id, b.id]); assert.ok((await trabalhos()).every(x => x.state === 'completed')); assert.doesNotMatch(JSON.stringify(await trabalhos()), /exemplo\.pt/);
});
test('um aviso por email passa pela fila só com o id, e volta a tentar se o correio falhar', async t => {
  t.mock.method(console, 'error', () => {});
  const m = await comContas(), pglite = { db: fromPglite(m.db as PGlite), backend: 'pglite' as const }, dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  const preparar = await criarBoss(m.db, 'preparar', pglite); await prepararFila(preparar); await preparar.updateQueue(AVISO, { retryDelay: 1, retryBackoff: false }); await preparar.stop({ graceful: false });
  const fila = criarFila(m.db, () => criarBoss(m.db, 'enviar', pglite)), falhas = [{ code: 'ETIMEDOUT', message: rita.email }], enviados: any[] = [];
  const ctx = { db: m.db, fila, avisos: { enviar: () => {} } } as unknown as ContextoContas, quem = { id: dono.id, tipo: 'lojista', loja: { id: dono.loja } } as Conta;
  await darFuncao(ctx, quem, rita.id, 'gerente'); await fila.fechar();
  const trabalhos = async () => (await m.db.query(`select data, state, output::text from pgboss.job where name = 'aviso'`)).rows as any[];
  assert.deepEqual((await trabalhos()).map(x => Object.keys(x.data)), [['notificacao']]);
  const w = await criarBoss(m.db, 'trabalhar', pglite); abertos.push(w);
  await trabalhar(w, { db: m.db, segredo: SEGREDO, relatorios: { proposta: async () => null, criar: async () => null }, correio: { enviar: async (e: any) => { const f = falhas.shift(); if (f) throw f; enviados.push(e); } }, siteUrl: m.siteUrl, ficheiros: { apagar: async () => {} } as any }, 0.5);
  await ate(async () => (await trabalhos())[0]?.state === 'completed');
  assert.deepEqual(enviados.map(e => [e.para, e.assunto]), [[rita.email, 'Agora é gerente na loja Auto dono']]);
  assert.doesNotMatch(JSON.stringify(await trabalhos()), /exemplo\.pt/);
});
test('um pedido que segue para muitos stands não atrasa os outros avisos, e não espera entre emails', async () => {
  const m = await comContas(), pglite = { db: fromPglite(m.db as PGlite), backend: 'pglite' as const }, dono = await m.lojista('dono'), enviados: any[] = [];
  const preparar = await criarBoss(m.db, 'preparar', pglite); await prepararFila(preparar); await preparar.stop({ graceful: false });
  const fila = criarFila(m.db, () => criarBoss(m.db, 'enviar', pglite)), ctx = { db: m.db, fila, avisos: { enviar: () => {} } }, pedido = { solicitacao: dono.id, carro: 'Mini One', marca: 'Mini', operacao: 'vender' as const, concelho: 'Porto', prazo: null };
  await comAvisos(ctx, { email: true }, async (_t, avisar) => {
    for (let i = 0; i < 10; i++) await avisar({ tipo: 'solicitacao-nova', para: [dono.id], loja: dono.loja, email: true, dados: pedido });
    await avisar({ tipo: 'funcao', para: [dono.id], loja: dono.loja, email: true, dados: { funcao: 'gerente' } });
  }); await fila.fechar();
  const w = await criarBoss(m.db, 'trabalhar', pglite), inicio = Date.now(); abertos.push(w);
  await trabalhar(w, { db: m.db, segredo: SEGREDO, relatorios: { proposta: async () => null, criar: async () => null }, correio: { enviar: async (e: any) => { enviados.push(e.assunto); } }, siteUrl: m.siteUrl, ficheiros: { apagar: async () => {} } as any }, 2);
  await ate(async () => enviados.length === 11); assert.match(enviados[0], /Agora é gerente/); assert.ok(Date.now() - inicio < 12_000, 'a 2 s cada, eram mais de 20');
});
