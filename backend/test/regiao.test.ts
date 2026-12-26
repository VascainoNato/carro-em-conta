import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar } from '../src/coletor/comparar.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { lerDistrito } from '../src/config/distritos.ts';
import { distanciasPorDistrito } from '../src/models/concelho.model.ts';
import { avaliar } from '../src/services/avaliacao.service.ts';
import { mercado, veiculos } from '../src/services/mercado.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import { bd } from './apoio/bd.ts';

const MATOSINHOS = '1308', clio = { marca: 'renault', modelo: 'clio' };
let n = 0;
const an = (distrito: string | null, preco: number): AnuncioLido => ({ idExterno: String(++n), url: 'https://x.pt', titulo: 'Renault Clio 1.0 TCe', preco, ano: 2020, km: 40000 + n, combustivel: 'gasolina', caixa: 'manual', distrito });
async function montar(...anuncios: AnuncioLido[]) {
  const db = await bd('a'); await carregarConcelhos(db);
  await guardar(db, 'a', { anuncios, completa: true, nota: null }, '2026-01-01');
  return db;
}

test('lê os distritos da API e as ilhas da conta; o que não conhece fica vazio', () => {
  assert.deepEqual(['SETUBAL', 'VIANA DO CASTELO', 'Évora', 'Distrito de Faro', 'Ilha da Madeira', 'Ilha de Porto Santo', 'Ilha Terceira', 'Ilha do Corvo'].map(lerDistrito),
    ['Setúbal', 'Viana do Castelo', 'Évora', 'Faro', 'Madeira', 'Madeira', 'Açores', 'Açores']);
  for (const x of ['', null, undefined, 'MADRID', 'Porto Alegre']) assert.equal(lerDistrito(x), null);
});
test('distâncias: o próprio distrito é 0 e vem primeiro, as ilhas ficam no fim', async () => {
  const d = await distanciasPorDistrito(await montar(an('Porto', 1000)), MATOSINHOS), km = (x: string) => d.find(y => y.distrito === x)!.km;
  assert.equal(d.length, 20); assert.deepEqual(d[0], { distrito: 'Porto', km: 0 });
  assert.ok(km('Braga') < km('Coimbra') && km('Coimbra') < km('Lisboa') && km('Lisboa') < km('Faro'));
  assert.ok(km('Lisboa') > 230 && km('Lisboa') < 300, String(km('Lisboa')));
  assert.deepEqual(d.slice(-2).map(x => x.distrito).sort(), ['Açores', 'Madeira']);
});
test('uma só consulta: primeiro o distrito, depois os mais longe, com contagens de todas as páginas', async () => {
  const db = await montar(an('Lisboa', 5000), an('Porto', 9000), an(null, 1000), an('Braga', 7000), an('Porto', 8000), an('Madeira', 2000));
  const p = await veiculos(db, clio, 1, 50, MATOSINHOS);
  assert.deepEqual(p.itens.map(v => [v.distrito, v.preco]), [['Porto', 8000], ['Porto', 9000], ['Braga', 7000], ['Lisboa', 5000], ['Madeira', 2000], [null, 1000]]);
  assert.deepEqual([p.itens[0]!.distanciaKm, p.itens.at(-1)!.distanciaKm], [0, null]);
  assert.deepEqual(p.proximidade, { distrito: 'Porto', noDistrito: 2, fora: 3, semDistrito: 1 });
  const paginas = await Promise.all([1, 2, 3].map(i => veiculos(db, clio, i, 2, MATOSINHOS)));
  assert.deepEqual(paginas.flatMap(x => x.itens.map(v => v.id)), p.itens.map(v => v.id));
  assert.ok(paginas.every(x => x.total === 6 && x.proximidade!.noDistrito === 2));
});
test('sem concelho fica como antes; com um que não existe diz que campo corrigir', async () => {
  const db = await montar(an('Lisboa', 5000), an('Porto', 4000));
  const p = await veiculos(db, clio, 1, 10);
  assert.deepEqual([p.itens.map(v => v.preco), p.proximidade, p.itens[0]!.distanciaKm, p.itens[0]!.distrito], [[4000, 5000], null, null, 'Porto']);
  await assert.rejects(veiculos(db, clio, 1, 10, '9999'), (e: any) => e.estado === 400 && e.campos[0].campo === 'concelho');
});
test('a avaliação mostra os dois grupos e o preço continua a ser o do país todo', async () => {
  const db = await montar(...Array.from({ length: 15 }, () => an('Lisboa', 10000)), ...Array.from({ length: 14 }, () => an('Porto', 12000)), an('Braga', 11000));
  const pedido = { ...clio, operacao: 'comprar' as const, ano: 2020, km: 40000, preco: 11000, reparacao: 0 };
  const sem = await avaliar(db, pedido), com = await avaliar(db, { ...pedido, concelho: MATOSINHOS });
  const { veiculos: lista, proximidade } = com;
  assert.deepEqual({ ...com, veiculos: sem.veiculos, proximidade: null }, sem); assert.equal(sem.veiculos.length, 12);
  assert.deepEqual(proximidade, { distrito: 'Porto', noDistrito: 14, fora: 16, semDistrito: 0 });
  assert.deepEqual([lista.length, lista.slice(0, 12).every(v => v.distrito === 'Porto'), lista[12]!.distrito, lista[13]!.distrito], [24, true, 'Braga', 'Lisboa']);
});
test('uma recolha que deixe de trazer o distrito não apaga o que já se sabia', async () => {
  const a = an('Porto', 5000), db = await montar(a);
  await guardar(db, 'a', { anuncios: [{ ...a, distrito: null }], completa: true, nota: null }, '2026-01-02');
  assert.equal((await veiculos(db, clio, 1, 10)).itens[0]!.distrito, 'Porto');
  assert.equal((await mercado(db, clio)).resumo.anuncios, 1);
});
