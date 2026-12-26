import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarCompra, avaliarVenda, simular } from '../src/services/simulacao.service.ts';
import type { EntradaSimulacao } from '../src/types/simulacao.types.ts';

const e = (x: Partial<EntradaSimulacao>): EntradaSimulacao =>
  ({ perfil: 'lojista', operacao: 'comprar', mediana: 12900, objetivo: 1500, reparacao: 600, preco: null, desconto: 0.05, iva: true, ...x });

test('lojista compra a 10200', () => {
  const r = simular(e({ preco: 10200 }));
  assert.equal(r.valor, 9672); assert.equal(r.ganho?.valor, 1071); assert.equal(r.veredicto?.codigo, 'so-se-baixar');
  assert.equal(r.veredicto?.mensagem, 'Só se baixar 528 €');
});
test('lojista compra a 13000: prejuízo, sem IVA', () => {
  const r = simular(e({ preco: 13000 }));
  assert.equal(r.ganho?.valor, -1345); assert.equal(r.veredicto?.codigo, 'acima-do-limite'); assert.equal(r.avisos.length, 2);
});
test('lojista vende', () => {
  const r = simular(e({ operacao: 'vender', preco: 9500 }));
  assert.equal(r.valor, 12719); assert.equal(r.ganho?.valor, 1640); assert.equal(r.veredicto?.codigo, 'cabe-no-mercado');
});
test('particular compra', () => {
  const r = simular(e({ perfil: 'particular', objetivo: 600, reparacao: 400 }));
  assert.equal(r.valor, 11900); assert.equal(r.veredicto, null);
});
test('particular vende', () => {
  const r = simular(e({ perfil: 'particular', operacao: 'vender', objetivo: 12500, reparacao: 200 }));
  assert.equal(r.valor, 13368); assert.equal(r.ganho?.valor, 12055); assert.equal(r.veredicto?.codigo, 'apertado');
  assert.deepEqual(r.vendaAStand, { de: 7998, ate: 9030 });
});
test('fronteiras das respostas', () => {
  assert.deepEqual([10000, 10001, 10600, 10601].map(p => avaliarCompra(p, 10000).codigo), ['compensa', 'so-se-baixar', 'so-se-baixar', 'acima-do-limite']);
  assert.deepEqual([10050, 10051, 10600, 10601].map(p => avaliarVenda(p, 10000).codigo), ['cabe-no-mercado', 'apertado', 'apertado', 'dificil']);
});
test('as parcelas somam o resultado, a menos do arredondamento', () => {
  for (const perfil of ['lojista', 'particular'] as const) for (const operacao of ['comprar', 'vender'] as const) for (const iva of [true, false]) {
    const { contas } = simular(e({ perfil, operacao, iva, preco: 9500 }));
    const soma = contas.filter(c => c.tipo === 'parcela').reduce((s, c) => s + c.valor, 0);
    assert.ok(Math.abs(soma - contas.at(-1)!.valor) <= 3, `${perfil} ${operacao}: ${soma}`);
  }
});
test('avisa quando nenhum preço de compra serve', () => {
  const r = simular(e({ perfil: 'particular', mediana: 1000, objetivo: 2000, preco: 500 }));
  assert.equal(r.veredicto?.codigo, 'acima-do-limite'); assert.match(r.avisos[0]!, /nenhum preço/);
});
