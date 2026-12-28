import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarVenda } from '../src/hooks/venda.hook.ts';
import { avaliarCompra, simular } from '../src/services/simulacao.service.ts';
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
test('lucro em percentagem do custo: ao comprar, o máximo já conta com ele', () => {
  const r = simular(e({ objetivo: 15, objetivoEm: 'percentagem' }));
  assert.equal(r.valor, 9630); assert.equal(r.contas[2]!.rotulo, 'Lucro pretendido (15% do custo)');
  assert.deepEqual(r.lucro, { valor: 1534, doCusto: 15, daVenda: 12.5 });
  // Pagando esse máximo, o lucro é mesmo o que se pediu.
  assert.ok(Math.abs(simular(e({ objetivo: 0, preco: r.valor })).ganho!.valor - 1534) <= 1);
  assert.equal(simular(e({ objetivo: 15, objetivoEm: 'percentagem', iva: false, reparacao: 0 })).valor, 10657);
  const impossivel = simular(e({ mediana: 500, objetivo: 15, objetivoEm: 'percentagem' }));
  assert.ok(impossivel.valor <= 0); assert.equal(impossivel.lucro, null); assert.match(impossivel.avisos.at(-1)!, /nenhum preço/);
});
test('lucro em percentagem do custo: ao vender, é sobre o que se pagou e as despesas', () => {
  const venda = { operacao: 'vender', preco: 10000, reparacao: 0, iva: false, desconto: 0 } as const;
  const r = simular(e({ ...venda, objetivo: 20, objetivoEm: 'percentagem' }));
  assert.equal(r.valor, 12000); assert.deepEqual(r.lucro, { valor: 2000, doCusto: 20, daVenda: 16.7 });
  assert.equal(simular(e({ ...venda, reparacao: 1000, objetivo: 20, objetivoEm: 'percentagem' })).valor, 13200);
  assert.deepEqual(simular(e({ ...venda, objetivo: 12.5, objetivoEm: 'percentagem' })).contas[1], { rotulo: 'Lucro pretendido (12,5% do custo)', valor: 1250, tipo: 'parcela' });
});
test('lucro em percentagem da venda: ao vender e ao comprar', () => {
  const venda = { operacao: 'vender', preco: 10000, reparacao: 0, iva: false, desconto: 0, objetivo: 20, objetivoEm: 'percentagem-venda' } as const;
  const r = simular(e(venda));
  assert.equal(r.valor, 12500); assert.deepEqual(r.lucro, { valor: 2500, doCusto: 25, daVenda: 20 });
  assert.equal(r.contas[1]!.rotulo, 'Lucro pretendido (20% da venda)');
  // Com IVA e despesas: S = (6000 + 1,23 x 600) / (1 - 1,23 x 0,15).
  const s = simular(e({ ...venda, preco: 6000, reparacao: 600, iva: true, objetivo: 15 }));
  assert.equal(s.valor, 8262); assert.equal(s.lucro!.daVenda, 15);
  // Ao comprar, é sobre a venda esperada: 15% de 12.255.
  const c = simular(e({ objetivo: 15, objetivoEm: 'percentagem-venda' }));
  assert.equal(c.lucro!.valor, 1838); assert.equal(c.lucro!.daVenda, 15); assert.equal(c.valor, 9256);
  assert.ok(Math.abs(simular(e({ objetivo: 0, preco: c.valor })).ganho!.valor - 1838) <= 1);
});
test('a mesma conta em euros e em percentagem dá o mesmo resultado', () => {
  for (const objetivoEm of ['percentagem', 'percentagem-venda'] as const) for (const operacao of ['comprar', 'vender'] as const) for (const iva of [true, false]) {
    const p = simular(e({ operacao, iva, preco: 9500, objetivo: 18, objetivoEm })), lucro = Math.abs(p.contas.find(c => c.rotulo.startsWith('Lucro'))!.valor);
    assert.ok(Math.abs(simular(e({ operacao, iva, preco: 9500, objetivo: lucro })).valor - p.valor) <= 1);
  }
});
test('as parcelas somam o resultado, a menos do arredondamento', () => {
  for (const perfil of ['lojista', 'particular'] as const) for (const operacao of ['comprar', 'vender'] as const) for (const iva of [true, false]) for (const extra of perfil === 'lojista' ? [{}, { objetivo: 17.5, objetivoEm: 'percentagem' as const }, { objetivo: 17.5, objetivoEm: 'percentagem-venda' as const }] : [{}]) {
    const { contas } = simular(e({ perfil, operacao, iva, preco: 9500, ...extra }));
    const soma = contas.filter(c => c.tipo === 'parcela').reduce((s, c) => s + c.valor, 0);
    assert.ok(Math.abs(soma - contas.at(-1)!.valor) <= 3, `${perfil} ${operacao}: ${soma}`);
  }
});
test('avisa quando nenhum preço de compra serve', () => {
  const r = simular(e({ perfil: 'particular', mediana: 1000, objetivo: 2000, preco: 500 }));
  assert.equal(r.veredicto?.codigo, 'acima-do-limite'); assert.match(r.avisos[0]!, /nenhum preço/);
});
