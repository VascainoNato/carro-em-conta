import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar } from '../src/coletor/comparar.ts';
import { somarDias } from '../src/config/datas.ts';
import { agruparPrecos, calcularDiferencaPorAno } from '../src/hooks/mercado.hook.ts';
import { comparar, evolucao, mercado, veiculos } from '../src/services/mercado.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import { bd } from './apoio/bd.ts';

const an = (id: string, preco: number, x: Partial<AnuncioLido> = {}): AnuncioLido => ({ idExterno: id, url: 'u', titulo: 'Renault Clio 1.0 TCe', preco, ano: 2020, km: 40000 + Number(id), combustivel: 'gasolina', caixa: 'manual', ...x });
const ok = (anuncios: AnuncioLido[]) => ({ anuncios, completa: true, nota: null });
const clio = { marca: 'renault', modelo: 'clio' };

test('dias até sair ignora quem já lá estava na 1.ª recolha e exige 10 saídas', async () => {
  const db = await bd('a');
  const fixos = Array.from({ length: 80 }, (_, i) => an(String(i), 10000));
  const antigos = [an('900', 10000), an('901', 10000)];
  const novos = Array.from({ length: 10 }, (_, i) => an(String(500 + i), 10000));
  const dia = (n: number) => somarDias('2026-01-01', n);
  await guardar(db, 'a', ok([...fixos, ...antigos]), dia(0));
  for (let d = 1; d <= 4; d++) await guardar(db, 'a', ok([...fixos, ...antigos, ...novos.slice(0, 9)]), dia(d));
  for (let d = 5; d <= 7; d++) await guardar(db, 'a', ok(fixos), dia(d));
  let r = (await mercado(db, clio)).resumo;
  assert.equal(r.saidasDoMercado, 9); assert.equal(r.diasAteSair, null);
  await guardar(db, 'a', ok([...fixos, novos[9]!]), dia(8));
  for (let d = 9; d <= 11; d++) await guardar(db, 'a', ok(fixos), dia(d));
  r = (await mercado(db, clio)).resumo;
  assert.equal(r.saidasDoMercado, 10); assert.equal(r.diasAteSair, 3);
});
test('evolução usa o preço de cada dia e só aparece com história suficiente', async () => {
  const db = await bd('a');
  for (let d = 0; d < 6; d++) await guardar(db, 'a', ok([an('1', d < 3 ? 10000 : 9000)]), somarDias('2026-01-01', d));
  assert.equal((await evolucao(db, clio)).porDia, null);
  await guardar(db, 'a', ok([an('1', 9000)]), '2026-01-07');
  assert.deepEqual((await evolucao(db, clio)).porDia!.map(p => p.mediana), [10000, 10000, 10000, 9000, 9000, 9000, 9000]);
});
test('filtros, faixas de km, anos, tabela e comparação', async () => {
  const db = await bd('a');
  await guardar(db, 'a', ok([an('1', 10000), an('2', 12000, { km: 120000, combustivel: 'diesel', titulo: 'Renault Clio 1.5 dCi' }), an('3', 14000, { ano: 2021 }), an('4', 16000, { km: 250000 })]), '2026-01-01');
  const med = async (x: object) => (await mercado(db, { ...clio, ...x })).resumo.mediana;
  assert.equal(await med({ combustivel: 'diesel' }), 12000); assert.equal(await med({ versao: '1.5' }), 12000);
  assert.equal(await med({ ano: 2021 }), 14000); assert.equal(await med({ kmMax: 45000 }), 12000);
  const vazio = await mercado(db, { ...clio, ano: 1999 });
  assert.equal(vazio.meta.qualidade, 'sem-dados'); assert.equal(vazio.resumo.mediana, null); assert.deepEqual(vazio.resumo.faixas, []);
  const e = await evolucao(db, { ...clio, ano: 2020 });
  assert.deepEqual(e.porAno.map(a => a.ano), [2020, 2021]);
  assert.deepEqual(e.porKm.map(k => [k.de, k.ate, k.mediana]), [[0, 50000, 10000], [100000, 150000, 12000], [200000, null, 16000]]);
  const v = await veiculos(db, clio, 2, 3);
  assert.deepEqual([v.total, v.paginas, v.itens.length, v.itens[0]!.preco, v.itens[0]!.diasMinimo], [4, 2, 1, 16000, true]);
  const c = await comparar(db, [clio, { marca: 'fiat', modelo: '500' }]);
  assert.deepEqual(c.map(x => x.meta.qualidade), ['poucos-dados', 'sem-dados']);
});
test('faixas de preço e diferença entre anos', () => {
  assert.deepEqual(agruparPrecos([4600, 5000, 6900, 7000], 7200), [{ de: 4500, ate: 5000, quantos: 1 }, { de: 5000, ate: 5500, quantos: 1 }, { de: 5500, ate: 6000, quantos: 0 },
    { de: 6000, ate: 6500, quantos: 0 }, { de: 6500, ate: 7000, quantos: 1 }, { de: 7000, ate: 7500, quantos: 1 }]);
  const muitos = agruparPrecos([...Array.from({ length: 99 }, (_, i) => 5000 + i * 50), 90000]);
  assert.ok(muitos.length <= 7); assert.equal(muitos.at(-1)!.ate, null); assert.equal(muitos.reduce((t, f) => t + f.quantos, 0), 100);
  assert.deepEqual(agruparPrecos([]), []);
  const p = (ano: number, mediana: number, anuncios = 5) => ({ ano, mediana, anuncios });
  assert.equal(calcularDiferencaPorAno([p(2018, 8000), p(2019, 9000), p(2020, 11000), p(2022, 20000)]), 1500);
  assert.equal(calcularDiferencaPorAno([p(2018, 8000, 4), p(2019, 9000)]), null);
});
