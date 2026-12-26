import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { criarApp } from '../src/app.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { hashToken } from '../src/hooks/conta.hook.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { bd } from './apoio/bd.ts';

const servidores: Server[] = [];
after(() => { for (const s of servidores) s.close(); });

const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const contas = { operacao: 'comprar', objetivo: 1000, reparacao: 0, preco: 5000, iva: true };

/** Dez Clio parecidos, de 10.000 € a 10.900 €, e duas contas com sessão. */
async function montar() {
  const db = await bd('f');
  await carregarConcelhos(db);
  await db.query(`insert into anuncio (fonte_id, id_externo, url, titulo, marca, modelo, ano, km, preco_inicial, preco_atual, estado, primeira_vez, ultima_vez, verificado_em)
    select f.id, 'a' || i, 'https://x.pt/' || i, 'Renault Clio', 'Renault', 'clio', 2018, 80000 + i * 100, 10000 + i * 100, 10000 + i * 100, 'ativo', now(), now(), now() from fonte f, generate_series(0, 9) i`);
  for (const n of ['ana', 'rui']) await db.query(`with c as (insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em)
    values ($1, 'Nome', 'Rua', '4050-262', 'Porto', '1312', '1', now()) returning id) insert into sessao (token_hash, conta_id, expira_em) select $2, id, now() + interval '1 day' from c`, [`${n}@exemplo.pt`, hashToken(n)]);
  const s = criarApp(db, 'real', { correio: { enviar: async () => {} }, moradas: { procurar: async () => null }, segredo: 's'.repeat(32), recuperacaoPara: 'e@exemplo.pt', cookieSeguro: false, proxyIndicaIp: false }).listen(0);
  servidores.push(s); await new Promise(r => s.once('listening', r));
  const pedir = async (quem: string, metodo: string, corpo?: unknown, id = '') => {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api/conta/consultas${id && `/${id}`}`, { method: metodo, headers: { cookie: `sessao=${quem}`, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { estado: r.status, cache: r.headers.get('cache-control'), ...await r.json() as any };
  };
  return { db, pedir };
}

test('consultas: só com sessão, e nunca em cache', async () => {
  const { pedir } = await montar();
  for (const [m, c] of [['GET'], ['POST', { entrada }], ['DELETE']] as const) assert.equal((await pedir('ninguem', m, c)).erro.codigo, 'SEM_SESSAO');
  const r = await pedir('ana', 'GET'); assert.deepEqual(r.dados, []); assert.equal(r.cache, 'no-store');
});
test('guarda o pedido com o resultado calculado no servidor', async () => {
  const { pedir } = await montar();
  const r = await pedir('ana', 'POST', { entrada, mercado: 1, valor: 1, veredicto: { codigo: 'caro', mensagem: 'x' } });
  assert.equal(r.estado, 200);
  const { id, feitaEm, ...resto } = r.dados; assert.ok(id && feitaEm);
  assert.deepEqual(resto, { tipo: 'avaliacao', entrada, contas: null, mercado: 10450, valor: null, veredicto: { codigo: 'bom-preco', mensagem: 'Bom preço' } });
  assert.deepEqual((await pedir('ana', 'GET')).dados, [r.dados]);
});
test('o lojista guarda também a conta do lucro', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada: { ...entrada, preco: null }, contas });
  assert.equal(dados.veredicto.codigo, 'compensa'); assert.ok(dados.valor > 5000 && dados.valor < 10450); assert.deepEqual(dados.contas, contas);
  assert.equal((await pedir('ana', 'POST', { entrada: { ...entrada, operacao: 'vender' }, contas: { ...contas, operacao: 'vender', preco: null } })).estado, 400);
});
test('sem carros parecidos não inventa preço', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada: { ...entrada, modelo: 'outro' }, contas });
  assert.deepEqual([dados.mercado, dados.valor, dados.veredicto], [null, null, null]);
});
test('repetir atualiza a mesma linha e passa-a para cima', async () => {
  const { db, pedir } = await montar();
  const a = await pedir('ana', 'POST', { entrada }), b = await pedir('ana', 'POST', { entrada: { ...entrada, km: 90000 } });
  await db.query('update anuncio set preco_atual = preco_atual - 2000');
  const c = await pedir('ana', 'POST', { entrada });
  assert.equal(c.dados.id, a.dados.id); assert.equal(c.dados.mercado, 8450);
  assert.deepEqual((await pedir('ana', 'GET')).dados.map((x: any) => x.id), [a.dados.id, b.dados.id]);
});
test('cada um só vê e apaga as suas', async () => {
  const { pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada }); await pedir('rui', 'POST', { entrada });
  await pedir('rui', 'DELETE', undefined, dados.id); assert.equal((await pedir('ana', 'GET')).dados.length, 1);
  assert.equal((await pedir('ana', 'DELETE', undefined, 'abc')).estado, 400);
  await pedir('ana', 'DELETE', undefined, dados.id); assert.equal((await pedir('ana', 'GET')).dados.length, 0);
  await pedir('ana', 'POST', { entrada }); await pedir('ana', 'DELETE');
  assert.equal((await pedir('ana', 'GET')).dados.length, 0); assert.equal((await pedir('rui', 'GET')).dados.length, 1);
});
test('ficam as 50 mais recentes, até 12 meses, e saem com a conta', async () => {
  const { db, pedir } = await montar(), quantas = async () => (await db.query('select count(*)::int n from consulta')).rows[0].n;
  await db.query(`insert into consulta (conta_id, pedido, resultado, chave, feita_em) select id, jsonb_build_object('n', i), '{}', i::text, now() - make_interval(days => i) from conta, generate_series(1, 55) i where email = 'ana@exemplo.pt'`);
  await pedir('ana', 'POST', { entrada }); assert.equal(await quantas(), 50);
  await db.query(`update consulta set feita_em = now() - interval '13 months' where pedido ? 'n'`); await limparExpirados(db); assert.equal(await quantas(), 1);
  await db.query('delete from conta'); assert.equal(await quantas(), 0);
});
test('a calculadora guarda uma linha por carro, com as últimas contas', async () => {
  const { pedir } = await montar(), calculo = { perfil: 'particular', operacao: 'comprar', objetivo: 500, reparacao: 0, preco: null, iva: true, desconto: 0.05, mediana: null };
  const guardar = (c: object | null, e = {}) => pedir('ana', 'POST', { tipo: 'calculadora', entrada: { ...entrada, ...e }, contas: c });
  const a = await guardar(calculo);
  assert.deepEqual([a.dados.tipo, a.dados.mercado, a.dados.valor, a.dados.veredicto, a.dados.entrada.preco], ['calculadora', 10450, 9950, null, null]);
  // Outros valores, e até passar a vender, continuam a ser o mesmo resultado.
  const b = await guardar({ ...calculo, operacao: 'vender', objetivo: 9500, mediana: 12000 }, { operacao: 'comprar' });
  assert.equal(b.dados.id, a.dados.id); assert.deepEqual([b.dados.entrada.operacao, b.dados.mercado, b.dados.valor, b.dados.veredicto.codigo], ['vender', 10450, 10000, 'cabe-no-mercado']);
  assert.notEqual((await guardar(null, { km: 90000 })).dados.id, a.dados.id);
  // O mesmo carro em Comprar é outra consulta.
  await pedir('ana', 'POST', { entrada }); assert.deepEqual((await pedir('ana', 'GET')).dados.map((c: any) => c.tipo), ['avaliacao', 'calculadora', 'calculadora']);
  assert.equal((await guardar({ ...calculo, perfil: 'lojista', operacao: 'vender' })).erro.campos[0].campo, 'contas.preco');
  // Sem preço do mercado, só há contas com o valor da pessoa.
  assert.equal((await guardar(calculo, { modelo: 'outro' })).dados.valor, null);
  assert.equal((await guardar({ ...calculo, mediana: 5000 }, { modelo: 'outro' })).dados.valor, 4500);
});
test('a comparação guarda o preço de cada modelo, pela ordem pedida', async () => {
  const { pedir } = await montar(), clio = { marca: 'Renault', modelo: 'clio', ano: 2018 }, outro = { marca: 'Fiat', modelo: '500' };
  const a = await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [clio, outro], resultados: [{ anuncios: 1, mediana: 1 }] });
  assert.deepEqual(a.dados.resultados, [{ anuncios: 10, mediana: 10450 }, { anuncios: 0, mediana: null }]);
  assert.deepEqual(a.dados.modelos[1], { marca: 'Fiat', modelo: '500', ano: null, kmMin: null, kmMax: null, combustivel: null, caixa: null, versao: null });
  const b = await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [{ ...outro, ano: null }, clio] });
  assert.equal(b.dados.id, a.dados.id); assert.equal(b.dados.modelos[0].marca, 'Fiat'); assert.equal(b.dados.resultados[1].mediana, 10450);
  assert.equal((await pedir('ana', 'GET')).dados.length, 1);
  assert.equal((await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [clio, clio, clio, clio] })).estado, 400);
  assert.equal((await pedir('ana', 'POST', { tipo: 'outra' })).erro.codigo, 'PEDIDO_INVALIDO');
});
test('uma consulta guardada antes de haver tipos continua a ser a mesma', async () => {
  const { db, pedir } = await montar();
  const { dados } = await pedir('ana', 'POST', { entrada });
  await db.query(`update consulta set pedido = pedido - 'tipo', chave = md5((pedido - 'tipo')::text)`);
  assert.equal((await pedir('ana', 'GET')).dados[0].tipo, 'avaliacao');
  await pedir('ana', 'POST', { tipo: 'avaliacao', entrada }); assert.deepEqual((await pedir('ana', 'GET')).dados.map((c: any) => c.id), [dados.id]);
});
test('abrir uma consulta dá o resultado inteiro, como estava nesse dia', async () => {
  const { db, pedir } = await montar();
  const a = (await pedir('ana', 'POST', { entrada: { ...entrada, preco: null }, contas })).dados;
  const calc = (await pedir('ana', 'POST', { tipo: 'calculadora', entrada, contas: null })).dados;
  const comp = (await pedir('ana', 'POST', { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'Fiat', modelo: '500' }] })).dados;
  assert.ok(!('visto' in a)); assert.ok((await pedir('ana', 'GET')).dados.every((c: any) => !('visto' in c)));
  // Os preços mudam e os anúncios saem: o que se viu fica igual.
  await db.query('update anuncio set preco_atual = preco_atual - 2000'); await db.query(`update anuncio set estado = 'encerrado' where id_externo = 'a1'`);
  const ver = async (id: string) => (await pedir('ana', 'GET', undefined, id)).dados;
  const { visto, ...resto } = await ver(a.id);
  assert.deepEqual(resto, a); assert.equal(visto.avaliacao.precos.mercado, 10450); assert.equal(visto.avaliacao.veiculos.length, 10); assert.equal(visto.simulacao.valor, a.valor);
  const c = (await ver(calc.id)).visto; assert.deepEqual([c.simulacao, c.mercado.resumo.anuncios, c.mercado.veiculos.itens.length, c.mercado.evolucao.porAno.length], [null, 10, 10, 1]);
  assert.deepEqual((await ver(comp.id)).visto.modelos.map((m: any) => m.resumo.mediana), [10450, null]);
});
test('ninguém abre a consulta de outra pessoa, e uma antiga diz que não tem o resultado inteiro', async () => {
  const { db, pedir } = await montar(), { id } = (await pedir('ana', 'POST', { entrada })).dados;
  assert.equal((await pedir('rui', 'GET', undefined, id)).erro.codigo, 'NAO_ENCONTRADO'); assert.equal((await pedir('ninguem', 'GET', undefined, id)).erro.codigo, 'SEM_SESSAO');
  assert.equal((await pedir('ana', 'GET', undefined, 'abc')).estado, 400);
  await db.query('update consulta set visto = null'); assert.equal((await pedir('ana', 'GET', undefined, id)).dados.visto, null);
});
