import test from 'node:test';
import assert from 'node:assert/strict';
import { apagarConta } from '../src/models/conta.model.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { comContas } from './apoio/contas.ts';

const A = 'a'.repeat(32), B = 'b'.repeat(32);

test('cada um vê e revoga só os seus links', async () => {
  const { pedir, conta } = await comContas();
  const ana = await conta('ana'), rui = await conta('rui');
  await pedir('POST', '/conta/partilhas', { codigo: A, titulo: 'Renault Clio' }, ana.cookie);
  await pedir('POST', '/conta/partilhas', { codigo: A, titulo: 'De outro' }, rui.cookie); // O mesmo código não muda de dono.
  assert.deepEqual((await pedir('GET', '/conta/partilhas', undefined, rui.cookie)).json.dados, []);
  const [link] = (await pedir('GET', '/conta/partilhas', undefined, ana.cookie)).json.dados;
  assert.equal(link.titulo, 'Renault Clio'); assert.ok(!JSON.stringify(link).includes(A));
  await pedir('DELETE', `/conta/partilhas/${link.id}`, undefined, rui.cookie);
  assert.deepEqual((await pedir('POST', '/partilhas/ativas', { codigos: [A, B] })).json.dados, [A]);
  await pedir('DELETE', `/conta/partilhas/${link.id}`, undefined, ana.cookie);
  assert.deepEqual((await pedir('POST', '/partilhas/ativas', { codigos: [A] })).json.dados, []);
  assert.equal((await pedir('GET', '/conta/partilhas')).estado, 401);
});
test('os links vêm em páginas, sem repetir nem faltar nenhum', async () => {
  const { pedir, conta } = await comContas(), ana = await conta('ana');
  for (let i = 10; i < 33; i++) await pedir('POST', '/conta/partilhas', { codigo: String(i).repeat(16), titulo: `Carro ${i}` }, ana.cookie);
  const paginas = [];
  for (const n of [1, 2, 3]) paginas.push((await pedir('GET', `/conta/partilhas?pagina=${n}&porPagina=10`, undefined, ana.cookie)).json);
  assert.deepEqual(paginas.map(p => p.dados.length), [10, 10, 3]);
  assert.equal(new Set(paginas.flatMap(p => p.dados.map((l: any) => l.id))).size, 23);
  assert.deepEqual([paginas[0].meta.total, paginas[0].meta.paginas], [23, 3]);
  assert.equal((await pedir('GET', '/conta/partilhas?porPagina=5000', undefined, ana.cookie)).estado, 400);
});
test('os links acabam com a conta e com o prazo, e o código nunca fica guardado', async () => {
  const { db, pedir, conta } = await comContas();
  const ana = await conta('ana'), rui = await conta('rui');
  await pedir('POST', '/conta/partilhas', { codigo: A, titulo: 'x' }, ana.cookie);
  await pedir('POST', '/conta/partilhas', { codigo: B, titulo: 'y' }, rui.cookie);
  assert.ok(!JSON.stringify((await db.query('select * from partilha')).rows).includes(A));
  await apagarConta(db, ana.id);
  await db.query("update partilha set expira_em = now() - interval '1 minute'");
  assert.deepEqual((await pedir('POST', '/partilhas/ativas', { codigos: [A, B] })).json.dados, []);
  await limparExpirados(db);
  assert.equal((await db.query('select 1 from partilha')).rows.length, 0);
});
test('o link de uma consulta pára com ela e volta com ela, e quem a fez pode fechá-lo', async () => {
  const { pedir, conta, db } = await comContas(), ana = await conta('ana'), rui = await conta('rui');
  const consulta = (await pedir('POST', '/conta/consultas', { entrada: { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 } }, ana.cookie)).json.dados.id;
  assert.equal((await pedir('POST', '/conta/partilhas', { codigo: A, titulo: 'x', consulta }, rui.cookie)).estado, 404, 'a consulta não é dele');
  await pedir('POST', '/conta/partilhas', { codigo: A, titulo: 'Clio', consulta }, ana.cookie); await pedir('POST', '/conta/partilhas', { codigo: B, titulo: 'solto' }, ana.cookie);
  const estado = async () => { const { dados, meta } = (await pedir('POST', '/partilhas/ativas', { codigos: [A, B, 'c'.repeat(32)] })).json; return [dados, meta.suspensos]; };
  const acessos = async (c = ana.cookie) => (await pedir('GET', `/conta/consultas/${consulta}/acessos`, undefined, c)).json;
  assert.deepEqual(await estado(), [[A, B], []]); assert.deepEqual((await acessos()).dados.links.map((l: any) => l.titulo), ['Clio']); assert.equal((await acessos(rui.cookie)).erro.codigo, 'NAO_ENCONTRADO');
  await pedir('DELETE', `/conta/consultas/${consulta}`, undefined, ana.cookie); assert.deepEqual(await estado(), [[B], [A]]); assert.equal((await pedir('GET', '/conta/partilhas', undefined, ana.cookie)).json.dados.length, 1);
  await pedir('POST', `/conta/consultas/${consulta}/reativar`, undefined, ana.cookie); assert.deepEqual(await estado(), [[A, B], []]);
  // Um link que outra pessoa criou desta consulta também é de quem a fez.
  await db.query('update partilha set conta_id = $1 where consulta_id = $2', [rui.id, consulta]);
  await pedir('DELETE', `/conta/partilhas/${(await acessos()).dados.links[0].id}`, undefined, ana.cookie); assert.deepEqual(await estado(), [[B], []]);
});
