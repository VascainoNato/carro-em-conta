import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar } from '../src/coletor/comparar.ts';
import { semContas } from '../src/hooks/consulta.hook.ts';
import { avaliarBase, calcularPesos, compararMesmoValor, descreverModelo, linhaDosKm, modelosProximos, precosPorGrupo } from '../src/hooks/relatorio.hook.ts';
import { avaliar } from '../src/services/avaliacao.service.ts';
import { comparar } from '../src/services/mercado.service.ts';
import { simular } from '../src/services/simulacao.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import type { ConsultaVista } from '../src/types/consulta.types.ts';
import { bd } from './apoio/bd.ts';

const an = (id: number, x: Partial<AnuncioLido> = {}): AnuncioLido => ({ idExterno: String(id), url: `https://www.olx.pt/${id}`, titulo: 'Renault Clio 1.0', preco: 10000, ano: 2020, km: 50_001 + id * 1001, combustivel: 'gasolina', caixa: 'manual', marca: 'Renault', modelo: 'clio', ...x });
const pedido = { marca: 'renault', modelo: 'clio', ano: 2020, km: 60_000, preco: null, reparacao: 0 };
async function com(anuncios: AnuncioLido[]) { const db = await bd('a'); await guardar(db, 'a', { anuncios, completa: true, nota: null }, '2026-01-01'); return db; }
/** 10% por ano e 2% por 10.000 km, sem ruído. */
const preco = (ano: number, km: number) => 20000 * Math.exp(0.1 * (ano - 2020) - 0.02 * km / 10_000);
const frota = (n: number, x: object = {}) => Array.from({ length: n }, (_, i) => { const ano = 2016 + i % 5, km = 20_000 + (i * 37_003) % 150_000; return { ano, km, preco: preco(ano, km), combustivel: 'diesel', caixa: 'manual', ...x }; });

test('separa o peso do ano do peso dos km, dentro de cada combustível', () => {
  assert.deepEqual(calcularPesos(frota(25), 10000), { porAno: 952, por10Mil: 198, carros: 25 });
  const caros = frota(25, { combustivel: 'eletrico' }).map(c => ({ ...c, preco: c.preco * 3 }));
  assert.deepEqual(calcularPesos([...frota(25), ...caros], 10000), { porAno: 952, por10Mil: 198, carros: 50 }, 'um grupo mais caro não muda os pesos');
});
test('não inventa pesos: poucos carros, sentido ao contrário, ano e km sempre juntos', () => {
  assert.equal(calcularPesos(frota(19), 10000), null);
  assert.equal(calcularPesos(frota(25).map(c => ({ ...c, km: null })), 10000), null);
  assert.equal(calcularPesos(frota(25).map(c => ({ ...c, preco: 1e8 / c.preco })), 10000), null);
  assert.equal(calcularPesos(frota(25).map(c => ({ ...c, km: (2026 - c.ano) * 15_000 })), 10000), null);
  assert.equal(calcularPesos(frota(25).map(c => ({ ...c, km: 50_000 })), 10000), null);
  assert.deepEqual(calcularPesos(frota(25).map(c => ({ ...c, ano: 2020, preco: preco(2020, c.km) })), 10000), { porAno: null, por10Mil: 198, carros: 25 });
});
test('um grupo precisa de 5 carros, e um só grupo não compara nada', () => {
  const l = (nome: string | null, n: number, p: number) => Array.from({ length: n }, () => ({ nome, preco: p }));
  assert.deepEqual(precosPorGrupo([...l('a', 5, 10), ...l('b', 7, 20), ...l('c', 4, 1), ...l(null, 9, 1)], c => c.nome), [{ nome: 'b', mediana: 20, anuncios: 7 }, { nome: 'a', mediana: 10, anuncios: 5 }]);
  assert.deepEqual(precosPorGrupo([...l('a', 9, 10), ...l('b', 4, 20)], c => c.nome), []);
});
test('a linha dos km: grupos iguais, por ordem, sem dois pontos nos mesmos km', () => {
  const carros = (n: number, km = (i: number) => i * 1000) => Array.from({ length: n }, (_, i) => ({ km: km(n - i), preco: 10000 - (n - i) }));
  assert.deepEqual([linhaDosKm(carros(7)), linhaDosKm(carros(30, () => 50_000))], [[], []]);
  assert.deepEqual([carros(8), carros(17), carros(300)].map(c => linhaDosKm(c).length), [4, 5, 8]);
  const l = linhaDosKm(carros(300));
  assert.equal(l.reduce((s, p) => s + p.anuncios, 0), 300); assert.ok(l.every((p, i) => p.anuncios >= 37 && p.anuncios <= 38 && (i === 0 || p.km > l[i - 1]!.km)));
  assert.deepEqual(linhaDosKm(carros(8))[0], { km: 1500, mediana: 9999, anuncios: 2 });
  const repetidos = linhaDosKm(carros(12, i => (i <= 8 ? 10_000 : i * 10_000)));
  assert.equal(new Set(repetidos.map(p => p.km)).size, repetidos.length); assert.equal(repetidos.reduce((s, p) => s + p.anuncios, 0), 12);
});
test('comprar sem poupar: a linha a zero não aparece nas contas', () => {
  const e = { perfil: 'particular' as const, operacao: 'comprar' as const, mediana: 12900, objetivo: 0, reparacao: 600, preco: 12000, desconto: 0.05, iva: false }, r = simular(e);
  assert.deepEqual([r.valor, r.veredicto?.codigo, r.lucro, r.cenarios, r.contas.map(c => c.rotulo)], [12300, 'compensa', null, null, ['Mediana anunciada', 'Reparações e despesas', 'Máximo a oferecer']]);
  assert.equal(simular({ ...e, objetivo: 500 }).contas.length, 4);
});
test('modelos próximos: preço até 5%, um ano para cada lado, um só por modelo e nunca o próprio', () => {
  const m = (modelo: string, ano: number, mediana: number, anuncios = 10) => ({ marca: 'X', modelo, ano, mediana, km: 1, anuncios });
  const lista = [m('a', 2020, 10400), m('a', 2021, 10100), m('b', 2019, 9500, 30), m('c', 2020, 9499), m('d', 2022, 10000), m('proprio', 2020, 10000)];
  assert.deepEqual(modelosProximos(lista, { marca: 'x', modelo: 'Proprio', ano: 2020 }, 10000).map(x => [x.modelo, x.ano]), [['b', 2019], ['a', 2021]]);
  assert.deepEqual(modelosProximos(lista, { marca: 'x', modelo: 'a', ano: null }, 10000), []);
});
test('a base da comparação', () => {
  const nivel = (n: number, baixo: number, alto: number, passo = 0, umModelo = true) => avaliarBase(n, { baixo, alto, mercado: 0, media: 0 }, passo, umModelo).nivel;
  assert.deepEqual([nivel(30, 100, 140), nivel(29, 100, 140), nivel(30, 100, 141), nivel(30, 100, 140, 2), nivel(30, 100, 140, 0, false)], ['alta', 'media', 'media', 'media', 'media']);
  assert.deepEqual([nivel(14, 100, 110), nivel(50, 100, 201), nivel(50, 100, 110, 3)], ['baixa', 'baixa', 'baixa']);
});
test('o detalhe da avaliação: régua, concorrentes, distritos e sites', async () => {
  const db = await com([
    ...Array.from({ length: 10 }, (_, i) => an(i, { preco: 9000 + i * 100, distrito: 'Porto' })),
    ...Array.from({ length: 10 }, (_, i) => an(20 + i, { preco: 11000 + i * 100, distrito: 'Lisboa', url: `https://www.standvirtual.com/${i}` })), an(50, { preco: 10500, distrito: null })]);
  const v = await avaliar(db, { ...pedido, operacao: 'vender' }), d = v.detalhe!;
  assert.deepEqual([v.parecidos, d.minimo, d.maximo, d.abaixo], [15, 9000, 11400, { baixo: 4, mercado: 7, alto: 11 }]);
  assert.deepEqual(d.distritos, [{ nome: 'Lisboa', mediana: 11450, anuncios: 10 }, { nome: 'Porto', mediana: 9450, anuncios: 10 }]);
  assert.deepEqual([d.combustiveis, d.proximos, d.base.carros, d.base.recolha, d.base.nivel], [[], [], 15, '2026-01-01', 'media']);
  assert.equal(d.concorrentes!.quantos, 7); assert.equal(d.concorrentes!.carros.length, 5); assert.ok(d.concorrentes!.carros.every(c => c.km! < 60_000 && c.preco < v.precos!.mercado));
  const compra = (await avaliar(db, { ...pedido, operacao: 'comprar' })).detalhe!;
  assert.equal(compra.concorrentes, null);
  assert.equal((await avaliar(db, { ...pedido, ano: 1990, operacao: 'vender' })).detalhe, null, 'sem preço não há detalhe');
});
test('o detalhe nunca muda com o preço que a pessoa escreveu', async () => {
  const db = await com(Array.from({ length: 12 }, (_, i) => an(i, { preco: 9000 + i * 100 })));
  for (const operacao of ['comprar', 'vender'] as const) {
    const sem = await avaliar(db, { ...pedido, operacao }), comPreco = await avaliar(db, { ...pedido, operacao, preco: 7777, reparacao: 333 });
    assert.deepEqual(comPreco.detalhe, sem.detalhe);
  }
});
test('com todos os modelos não há pesos nem grupos, e num intervalo largo também não há grupos', async () => {
  const db = await com(Array.from({ length: 24 }, (_, i) => an(i, { preco: 9000 + i * 100, ano: 2010 + i % 12, distrito: i % 2 ? 'Porto' : 'Lisboa' })));
  const todos = (await avaliar(db, { ...pedido, modelo: null, ano: null, km: null, operacao: 'comprar' })).detalhe!;
  assert.deepEqual([todos.pesos, todos.linha, todos.distritos, todos.proximos], [null, [], [], []]);
  const largo = async (anoMin: number) => (await avaliar(db, { ...pedido, ano: null, km: null, anoMin, anoMax: 2021, operacao: 'comprar' })).detalhe!.distritos.length;
  assert.deepEqual([await largo(2010), await largo(2015)], [0, 2]);
});
test('compara o perfil dos modelos e o que o mesmo valor compra', async () => {
  const db = await com([...Array.from({ length: 6 }, (_, i) => an(i, { preco: 10000, ano: 2020 })), ...Array.from({ length: 6 }, (_, i) => an(10 + i, { preco: 14000, ano: 2022, modelo: 'megane', titulo: 'Renault Megane 1.0', combustivel: i ? 'diesel' : 'gasolina', distrito: 'Porto' }))]);
  const [clio, megane] = await comparar(db, [{ marca: 'Renault', modelo: 'clio' }, { marca: 'Renault', modelo: 'megane' }]);
  assert.deepEqual([clio!.mesmoValor, megane!.mesmoValor], [{ valor: 12000, ano: null, mediana: null }, { valor: 12000, ano: null, mediana: null }]);
  assert.deepEqual([megane!.perfil?.combustivel, megane!.perfil?.distrito, clio!.perfil?.distrito, clio!.perfil?.pesos], [{ nome: 'diesel', parte: 83 }, { nome: 'Porto', parte: 100 }, null, null]);
  assert.equal(clio!.resumo.percentagemBaixaram, null, 'um dia de recolha não chega para ver descidas');
  assert.equal(descreverModelo([], true), null);
  const ano = (a: number, mediana: number, anuncios = 5) => ({ ano: a, mediana, anuncios }), m = (mediana: number | null, porAno: ReturnType<typeof ano>[]) => ({ resumo: { mediana } as never, porAno });
  assert.deepEqual(compararMesmoValor([m(9000, [ano(2018, 10900), ano(2019, 11100), ano(2020, 11000, 4)]), m(13000, [ano(2015, 9000)])]), [{ valor: 11000, ano: 2019, mediana: 11100 }, { valor: 11000, ano: null, mediana: null }]);
  assert.deepEqual(compararMesmoValor([m(9000, []), m(null, [])]), [null, null]);
});
test('cenários de venda: o de 5% dá o lucro da conta, e no preço sem lucro não sobra nada', () => {
  const e = { perfil: 'lojista' as const, operacao: 'comprar' as const, mediana: 12900, objetivo: 1500, reparacao: 600, preco: 10200, desconto: 0.05, iva: true };
  const r = simular(e), c = r.cenarios!;
  assert.deepEqual(c.vendas.map(v => v.abaixo), [0, 0.03, 0.05, 0.1]); assert.ok(Math.abs(c.vendas[2]!.lucro - r.ganho!.valor) <= 1);
  assert.deepEqual([c.custo, c.comMaximo, c.semLucro], [10200, false, 10938]);
  const naLinha = (iva: boolean, reparacao: number) => { const s = simular({ ...e, iva, reparacao }).cenarios!; return simular({ ...e, iva, reparacao, mediana: s.semLucro, desconto: 0 }).ganho!.valor; };
  for (const v of [naLinha(true, 600), naLinha(false, 600), naLinha(true, 0)]) assert.ok(v >= 0 && v <= 1, String(v));
  const semPreco = simular({ ...e, preco: null }); assert.deepEqual([semPreco.cenarios!.custo, semPreco.cenarios!.comMaximo], [semPreco.valor, true]);
  assert.equal(simular({ ...e, preco: null, objetivo: 50000 }).cenarios, null, 'sem preço de compra possível');
  assert.equal(simular({ ...e, operacao: 'vender' }).cenarios!.custo, 10200); assert.equal(simular({ ...e, perfil: 'particular' }).cenarios, null);
});
test('em "só o preço de mercado" os cenários não saem, e o detalhe sai', () => {
  const visto = { avaliacao: { analise: {}, intervalo: {}, detalhe: { minimo: 1 } }, simulacao: { cenarios: {} } };
  const c = semContas({ tipo: 'avaliacao', entrada: { preco: 5 }, contas: {}, visto } as unknown as ConsultaVista) as unknown as { visto: typeof visto };
  assert.deepEqual([c.visto.simulacao, c.visto.avaliacao.detalhe], [null, { minimo: 1 }]);
});
