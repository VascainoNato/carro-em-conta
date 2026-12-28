import test from 'node:test';
import assert from 'node:assert/strict';
import { lembrar, ligarCache } from '../src/hooks/cache.hook.ts';
import type { Db } from '../src/types/db.types.ts';

/** Um banco que só sabe dizer qual foi a última recolha. */
function falso() {
  const estado = { recolha: 1 };
  return { estado, db: { query: async () => ({ rows: [{ v: estado.recolha }] }) } as unknown as Db };
}

test('cache: pedidos iguais ao mesmo tempo fazem uma só conta, e os diferentes não se misturam', async () => {
  const { db } = falso(); ligarCache(db);
  let contas = 0;
  const fazer = (x: string) => async () => { contas++; await new Promise(r => setTimeout(r, 5)); return x; };
  assert.deepEqual(await Promise.all(Array.from({ length: 20 }, () => lembrar(db, 'm', { a: 1 }, fazer('um')))), Array(20).fill('um'));
  assert.equal(contas, 1);
  assert.equal(await lembrar(db, 'm', { a: 2 }, fazer('dois')), 'dois');
  assert.equal(await lembrar(db, 'outro', { a: 1 }, fazer('três')), 'três');
  assert.equal(contas, 3);
});
test('cache: uma recolha nova deita fora o que estava guardado', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const { db, estado } = falso(); ligarCache(db);
  let n = 0; const ler = () => lembrar(db, 'm', {}, async () => ++n);
  assert.equal(await ler(), 1);
  t.mock.timers.tick(6_000); assert.equal(await ler(), 1, 'sem recolha, mantém-se');
  estado.recolha = 2;
  t.mock.timers.tick(6_000); assert.equal(await ler(), 2);
  t.mock.timers.tick(11 * 60_000); assert.equal(await ler(), 3, 'e nada dura para sempre');
});
test('cache: uma falha não fica guardada, e sem a ligar lê-se sempre', async () => {
  const { db } = falso(); ligarCache(db);
  await assert.rejects(lembrar(db, 'm', {}, async () => { throw new Error('caiu'); }), /caiu/);
  assert.equal(await lembrar(db, 'm', {}, async () => 'voltou'), 'voltou');
  const solto = falso().db; let n = 0;
  for (let i = 0; i < 2; i++) await lembrar(solto, 'm', {}, async () => ++n);
  assert.equal(n, 2);
});
