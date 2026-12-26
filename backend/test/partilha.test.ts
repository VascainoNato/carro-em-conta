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
