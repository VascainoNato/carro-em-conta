import test from 'node:test';
import assert from 'node:assert/strict';
import { fonteAutorizada, guardar, registarFonte } from '../src/coletor/comparar.ts';
import { autorizarFonte } from '../src/models/fonte.model.ts';
import { mercado } from '../src/services/mercado.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import { bd } from './apoio/bd.ts';

const an = (id: string, preco: number, x: Partial<AnuncioLido> = {}): AnuncioLido => ({ idExterno: id, url: 'u', titulo: 'Renault Clio 1.0 TCe', preco, ano: 2020, km: 80000 + Number(id) * 10, combustivel: null, caixa: null, ...x });
const ok = (anuncios: AnuncioLido[]) => ({ anuncios, completa: true, nota: null });

test('novo, preço alterado, ausente, encerrado e reaberto', async () => {
  const db = await bd('a'), est = async (id: string) => (await db.query('select estado, faltas, preco_atual, encerrado_em::text e from anuncio where id_externo=$1', [id])).rows[0];
  const base = Array.from({ length: 10 }, (_, i) => an(String(i), 10000));
  let r = await guardar(db, 'a', ok(base), '2026-01-01'); assert.equal(r.novos, 10);
  const sem0 = base.slice(1).map(a => a.idExterno === '1' ? { ...a, preco: 9500 } : a);
  r = await guardar(db, 'a', ok(sem0), '2026-01-02'); assert.equal(r.precosAlterados, 1);
  assert.equal((await est('0')).estado, 'ausente');
  await guardar(db, 'a', ok(sem0), '2026-01-02'); assert.equal((await est('0')).faltas, 1, 'repetir no mesmo dia não soma faltas');
  await guardar(db, 'a', ok(sem0), '2026-01-03');
  r = await guardar(db, 'a', ok(sem0), '2026-01-04'); assert.equal(r.encerrados, 1);
  assert.deepEqual(await est('0'), { estado: 'encerrado', faltas: 3, preco_atual: 10000, e: '2026-01-01' });
  assert.equal(Number((await db.query(`select count(*) n from historico_preco h join anuncio a on a.id=h.anuncio_id where id_externo='1'`)).rows[0].n), 2);
  await guardar(db, 'a', ok(base), '2026-01-05'); assert.equal((await est('0')).estado, 'ativo');
});
test('uma recolha falhada não encerra anúncios', async () => {
  const db = await bd('a'), base = Array.from({ length: 10 }, (_, i) => an(String(i), 10000));
  await guardar(db, 'a', ok(base), '2026-01-01');
  for (const d of ['02', '03', '04', '05']) assert.equal((await guardar(db, 'a', ok(base.slice(0, 3)), `2026-01-${d}`)).completa, false);
  await guardar(db, 'a', { anuncios: base.slice(0, 9), completa: false, nota: 'Bloqueado' }, '2026-01-06');
  assert.equal(Number((await db.query(`select count(*) n from anuncio where estado='ativo'`)).rows[0].n), 10);
});
test('mediana ignora o mesmo carro repetido noutro site', async () => {
  const db = await bd('standvirtual', 'olx');
  await guardar(db, 'standvirtual', ok([an('1', 10000), an('2', 12000), an('3', 14000)]), '2026-01-01');
  await guardar(db, 'olx', ok([an('91', 14000, { km: 80030 }), an('92', 13000)]), '2026-01-01');
  const { resumo: m } = await mercado(db, { marca: 'renault', modelo: 'clio', ano: 2020 });
  assert.equal(m.anuncios, 4); assert.equal(m.mediana, 12500);
});
test('repetidos: conta o anúncio mais antigo, e outro toma o lugar dele quando sai do mercado', async () => {
  const db = await bd('a', 'b'), dez = (n: number) => Array.from({ length: 10 }, (_, i) => an(String(n + i), 10000, { km: 90000 + n * 100 + i * 10 }));
  const deA = dez(100), deB = dez(200), igual = { km: 80000 };
  await guardar(db, 'a', ok([an('1', 10000, igual), ...deA]), '2026-01-01');
  await guardar(db, 'b', ok([an('2', 10000, igual), ...deB]), '2026-01-01');
  const quem = async () => (await db.query(`select id_externo id, principal p, principal_estado pe from anuncio where id_externo in ('1', '2') order by 1`)).rows;
  assert.deepEqual(await quem(), [{ id: '1', p: true, pe: true }, { id: '2', p: false, pe: false }]);
  for (const d of ['02', '03', '04']) await guardar(db, 'a', ok(deA), `2026-01-${d}`);
  assert.deepEqual(await quem(), [{ id: '1', p: true, pe: true }, { id: '2', p: false, pe: true }], 'o que ficou à venda passa a contar entre os ativos');
});
test('sem autorização registada, não grava', async () => {
  const db = await bd('a'); await db.query('update fonte set autorizada=false');
  await assert.rejects(guardar(db, 'a', ok([an('1', 1)]), '2026-01-01'), /autorização/);
});
test('fonte sem documento fica bloqueada até ser autorizada', async () => {
  const db = await bd(); await registarFonte(db, 'a', null);
  await assert.rejects(fonteAutorizada(db, 'a'), /autorização/);
  assert.equal(await autorizarFonte(db, 'a', 'Contrato de teste'), true);
  assert.ok(await fonteAutorizada(db, 'a'));
  assert.equal(await autorizarFonte(db, 'inexistente', 'x'), false);
});
