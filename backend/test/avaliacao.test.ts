import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar } from '../src/coletor/comparar.ts';
import { agruparCatalogo, calcularPrecos, escolherParecidos, semRepetidos } from '../src/hooks/avaliacao.hook.ts';
import { avaliar, catalogo } from '../src/services/avaliacao.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import { bd } from './apoio/bd.ts';

const c = (ano: number, km: number, preco: number) => ({ ano, km, preco });
const an = (id: number, ano: number, km: number, preco: number): AnuncioLido =>
  ({ idExterno: String(id), url: 'https://x.pt', titulo: 'Mini Cooper 1.6', preco, ano, km, combustivel: 'gasolina', caixa: 'manual', marca: 'Mini', modelo: 'cooper' });
const pedido = { marca: 'mini', modelo: 'cooper', ano: 2009, km: 206000, preco: null, reparacao: 0 };

test('fica no critério apertado quando chega e só alarga quando falta', () => {
  const perto = Array.from({ length: 8 }, (_, i) => c(2009, 200_000 + i, 7000));
  assert.equal(escolherParecidos([...perto, c(2010, 206_000, 1)], { ano: 2009, km: 206_000 }).parecidos.length, 8);
  const r = escolherParecidos([...perto.slice(1), c(2010, 206_000, 1)], { ano: 2009, km: 206_000 });
  assert.deepEqual([r.passo, r.parecidos.length, r.criterio.anoMin, r.criterio.anoMax, r.criterio.kmMin], [1, 8, 2008, 2010, 164_800]);
  assert.equal(r.parecidos.at(-1)!.ano, 2010, 'o mais parecido vem primeiro');
});
test('o mesmo carro com preços diferentes conta uma vez, pelo mais barato', () => {
  assert.deepEqual(semRepetidos([c(2009, 194_900, 7990), c(2009, 194_900, 6990), c(2008, 164_000, 1), c(2008, 164_000, 2)]).map(x => x.preco), [1, 2, 6990]);
});
test('calcula os quartis com interpolação', () => {
  assert.deepEqual(calcularPrecos([1000, 2000, 3000, 4000]), { baixo: 1750, mercado: 2500, alto: 3250, media: 2500 });
});
test('avalia a venda e a compra com os carros parecidos', async () => {
  const db = await bd('a');
  await guardar(db, 'a', { anuncios: Array.from({ length: 9 }, (_, i) => an(i, 2009, 200_000 + i * 1000, 6000 + i * 250)).concat(an(99, 2024, 5000, 30000)), completa: true, nota: null }, '2026-01-01');
  const v = await avaliar(db, { ...pedido, operacao: 'vender', preco: 9000 });
  assert.deepEqual([v.parecidos, v.precos, v.analise?.codigo, v.analise?.maisBaratos], [9, { baixo: 6500, mercado: 7000, alto: 7500, media: 7000 }, 'dificil', 9]);
  assert.equal(v.faixas.reduce((s, f) => s + f.quantos, 0), 9); assert.ok(v.faixas.some(f => f.de <= 9000 && 9000 < f.ate!), 'inclui o preço do utilizador');
  assert.deepEqual([v.porAno, v.porKm], [[{ ano: 2009, mediana: 7000, anuncios: 9 }], [{ de: 200000, ate: null, mediana: 7000, anuncios: 9 }]]);
  assert.deepEqual(v.venda, { depoisDeNegociar: 6650, stand: { de: 4340, ate: 4900 } });
  const codigo = async (preco: number, reparacao = 0) => (await avaliar(db, { ...pedido, operacao: 'comprar', preco, reparacao })).analise!;
  assert.deepEqual([(await codigo(6500)).codigo, (await codigo(7500)).codigo, (await codigo(7501)).codigo, (await codigo(6500, 1100)).codigo], ['bom-preco', 'preco-normal', 'caro', 'caro']);
  assert.equal((await codigo(6500, 700)).diferenca, 200);
  assert.equal((await codigo(6500.1, 300.2)).total, 6800.3);
  assert.ok((await avaliar(db, { ...pedido, operacao: 'comprar', preco: 3000 })).avisos.some(a => /mais barato do que todos/.test(a)));
  const avisosCom = async (km: number) => (await avaliar(db, { ...pedido, km, operacao: 'vender' })).avisos.filter(a => /quilómetros do que este/.test(a));
  assert.match((await avisosCom(215_000))[0]!, /menos quilómetros/); assert.match((await avisosCom(195_000))[0]!, /mais quilómetros/); assert.deepEqual(await avisosCom(206_000), []);
  assert.deepEqual(await catalogo(db), [{ marca: 'Mini', modelos: [{ modelo: 'cooper', anuncios: 10, grupo: 'Mini normal (2/3 ou 5 portas)', versao: 'Cooper (gasolina)', parte: false }] }]);
  const l = agruparCatalogo(['coupe john cooper works', 'versao nao indicada', 'cooper'].map(modelo => ({ marca: 'Mini', modelo, variante: null, anuncios: 1 })))[0]!.modelos;
  assert.deepEqual(l.map(m => m.modelo), ['cooper', 'versao nao indicada', 'coupe john cooper works']); assert.equal(l[2]!.grupo, 'Coupé (2 lugares)');
});
test('sem parecidos suficientes não inventa um preço', async () => {
  const db = await bd('a');
  await guardar(db, 'a', { anuncios: [an(1, 2009, 200000, 6000), an(2, 2009, 210000, 7000)], completa: true, nota: null }, '2026-01-01');
  const v = await avaliar(db, { ...pedido, operacao: 'vender', preco: 5000 });
  assert.deepEqual([v.parecidos, v.precos, v.analise, v.venda, v.faixas], [2, null, null, null, []]);
  assert.equal(v.veiculos.length, 2);
});
test('avisa quando os preços são tão diferentes que podem misturar versões', async () => {
  const db = await bd('a'), aviso = /muito diferentes entre si/;
  const com = async (precos: number[]) => {
    await db.query('delete from anuncio');
    await guardar(db, 'a', { anuncios: precos.map((p, i) => an(i, 2009, 200_000 + i * 1000, p)), completa: true, nota: null }, '2026-01-01');
    return (await avaliar(db, { ...pedido, operacao: 'comprar' })).avisos.some(a => aviso.test(a));
  };
  assert.equal(await com([30000, 32000, 35000, 38000, 85000, 90000, 92000, 95000]), true);
  assert.equal(await com([5000, 6000, 7000, 8000, 9000, 9500, 10000, 30000]), false, 'um só carro caro não chega');
});
/** Cada linha: título, quantos, preço e, se for preciso, o ano. */
async function comBmw(linhas: [string, number, number, number?][]) {
  const db = await bd('a');
  const anuncios = linhas.flatMap(([titulo, n, preco, ano = 2020], j) => Array.from({ length: n }, (_, i): AnuncioLido => (
    { idExterno: `${j}-${i}`, url: 'https://x.pt', titulo, preco: preco + i * 10, ano, km: 50_001 + j * 100 + i, combustivel: 'diesel', caixa: 'manual', marca: 'BMW', modelo: 'serie 3' })));
  await guardar(db, 'a', { anuncios, completa: true, nota: null }, '2026-01-01');
  return { db, ver: (modelo: string) => avaliar(db, { operacao: 'vender', marca: 'BMW', modelo, ano: 2020, km: 50_000, preco: null, reparacao: 0 }) };
}
test('com a versão escolhida só contam os carros dela; sem ela, contam todos', async () => {
  const { db, ver } = await comBmw([['BMW 3 SERIES 320D 2.0 190', 9, 30000], ['BMW 3 SERIES 318D 2.0 150', 9, 20000], ['BMW 3 SERIES', 2, 10000], ['BMW 3 SERIES M3 3.0 510', 9, 90000]]);
  const v = await ver('serie 3 320d');
  assert.deepEqual([v.parecidos, v.precos?.mercado, v.veiculos[0]!.versao, v.avisos.some(a => /Juntámos/.test(a))], [9, 30040, '320d 2.0', false]);
  assert.equal((await ver('serie 3')).parecidos, 20, 'os M3 ficam de fora'); assert.equal((await ver('m3')).precos?.mercado, 90040);
  assert.deepEqual((await catalogo(db))[0]!.modelos.map(m => [m.modelo, m.anuncios, m.grupo, m.versao, m.parte]), [
    ['m3', 9, null, null, false], ['serie 3', 20, 'Série 3', 'Não sei a versão (todas)', false], ['serie 3 318d', 9, 'Série 3', '318d', true], ['serie 3 320d', 9, 'Série 3', '320d', true]]);
});
test('com poucos carros junta as versões mais próximas e diz quais', async () => {
  const { ver } = await comBmw([['BMW 3 SERIES 320D 2.0 190', 4, 30000], ['BMW 3 SERIES 318D 2.0 150', 3, 25000], ['BMW 3 SERIES 325D 2.0 224', 3, 35000], ['BMW 3 SERIES 330D 3.0 265', 9, 60000], ['BMW 3 SERIES 320I 2.0 184', 9, 1000]]);
  const v = await ver('serie 3 320d');
  assert.equal(v.parecidos, 10); assert.ok(v.avisos.includes('Há poucos 320d à venda. Juntámos as versões mais próximas: 318d, 325d.'));
});
test('sem versões próximas não inventa: diz para escolher todas', async () => {
  const { ver } = await comBmw([['BMW 3 SERIES 340I 3.0 326', 2, 50000], ['BMW 3 SERIES 318D 2.0 150', 9, 20000]]);
  const v = await ver('serie 3 340i');
  assert.equal(v.precos, null); assert.ok(v.avisos.some(a => /Não sei a versão/.test(a)));
});
