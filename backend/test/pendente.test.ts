import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBilhete } from '../src/hooks/bilhete.hook.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { comContas } from './apoio/contas.ts';

const CARRO = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 90_000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const AVALIACAO = { tipo: 'avaliacao', entrada: CARRO, contas: null, interesse: { intencao: 'negocio', prazo: '1-mes' } };
const SIMULACAO = { perfil: 'lojista', operacao: 'comprar', mediana: 12900, objetivo: 1500, reparacao: 600 };

test('sem sessão, nenhum resultado se vê; o que a página inicial usa continua aberto', async () => {
  const m = await comContas(), ana = await m.conta('ana');
  const pedidos: [string, string, unknown?][] = [['POST', '/avaliacoes', CARRO], ['POST', '/simulacoes', SIMULACAO], ['POST', '/comparacoes', { modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'BMW', modelo: 'serie 1' }] }], ['GET', '/mercado?marca=Renault&modelo=clio'], ['GET', '/mercado/evolucao?marca=Renault&modelo=clio'], ['GET', '/mercado/veiculos?marca=Renault&modelo=clio']];
  for (const [metodo, caminho, corpo] of pedidos) {
    const r = await m.pedir(metodo, caminho, corpo); assert.equal(r.estado, 401, caminho); assert.equal(r.json.erro.codigo, 'SEM_SESSAO');
    assert.equal((await m.pedir(metodo, caminho, corpo, ana.cookie)).estado, 200, caminho);
  }
  assert.equal((await m.pedir('GET', '/catalogo')).estado, 200); assert.notEqual((await m.pedir('GET', '/pesquisa?q=clio')).estado, 401);
  // Uma resposta só para quem tem sessão nunca pode ficar na rede de quem aloja o site.
  assert.equal((await fetch(`${m.base}/mercado?marca=Renault&modelo=clio`, { headers: { cookie: ana.cookie } })).headers.get('cache-control'), 'no-store');
});

test('o bilhete da fila pede as contas do PDF, e mais nada', async () => {
  const m = await comContas(), ana = await m.conta('ana'), bilhete = criarBilhete('s'.repeat(32), { consulta: ana.id, conta: ana.id });
  const com = (metodo: string, caminho: string, corpo?: unknown) => fetch(m.base + caminho, { method: metodo, headers: { 'content-type': 'application/json', 'x-bilhete': bilhete }, body: corpo ? JSON.stringify(corpo) : undefined }).then(r => r.status);
  assert.equal(await com('POST', '/avaliacoes', CARRO), 200); assert.equal(await com('POST', '/simulacoes', SIMULACAO), 200);
  assert.equal(await com('GET', '/mercado?marca=Renault&modelo=clio'), 401); assert.equal(await com('POST', '/conta/consultas', AVALIACAO), 401); assert.equal(await com('POST', '/consultas-pendentes/abrir'), 401);
});

test('a consulta espera pela conta, abre uma vez e fica no histórico com o interesse', async () => {
  const m = await comContas();
  const g = await m.pedir('POST', '/consultas-pendentes', AVALIACAO);
  assert.deepEqual([g.estado, g.json.dados], [200, null]); assert.match(g.cookie, /^pendente=/);
  const [linha] = (await m.db.query('select token_hash from consulta_pendente')).rows; assert.ok(!g.cookie.includes(linha.token_hash), 'no banco só fica o hash');
  assert.equal((await m.pedir('POST', '/consultas-pendentes/abrir', undefined, g.cookie)).estado, 401);

  const ana = await m.conta('ana'), rui = await m.conta('rui');
  assert.equal((await m.pedir('POST', '/consultas-pendentes/abrir', undefined, rui.cookie)).json.dados, null, 'sem o segredo não há nada');
  const a = await m.pedir('POST', '/consultas-pendentes/abrir', undefined, `${ana.cookie}; ${g.cookie}`);
  assert.deepEqual([a.json.dados.tipo, a.json.dados.entrada.modelo, a.json.dados.interesse], ['avaliacao', 'clio', AVALIACAO.interesse]);
  assert.equal(a.json.dados.interesse && 'interesse' in (await m.db.query('select pedido from consulta')).rows[0].pedido, false, 'o interesse não entra no pedido');
  assert.equal((await m.pedir('GET', '/conta/consultas', undefined, ana.cookie)).json.dados.length, 1);
  assert.equal((await m.pedir('POST', '/consultas-pendentes/abrir', undefined, `${rui.cookie}; ${g.cookie}`)).json.dados, null, 'só serve uma vez');
});

test('a nova substitui a anterior, os pedidos errados não ficam e as antigas são apagadas', async () => {
  const m = await comContas(), quantas = async () => (await m.db.query('select count(*)::int n from consulta_pendente')).rows[0].n;
  const g = await m.pedir('POST', '/consultas-pendentes', AVALIACAO);
  const n = await m.pedir('POST', '/consultas-pendentes', { ...AVALIACAO, entrada: { ...CARRO, ano: 2020 } }, g.cookie); assert.equal(await quantas(), 1); assert.notEqual(n.cookie, g.cookie);
  assert.equal((await m.pedir('POST', '/consultas-pendentes', { tipo: 'avaliacao', entrada: { marca: 'Renault' } })).estado, 400); assert.equal(await quantas(), 1);
  const ana = await m.conta('ana'); await m.db.query("update consulta_pendente set criada_em = now() - interval '8 days'");
  assert.equal((await m.pedir('POST', '/consultas-pendentes/abrir', undefined, `${ana.cookie}; ${n.cookie}`)).json.dados, null, 'fora do prazo não abre');
  await limparExpirados(m.db); assert.equal(await quantas(), 0);
});

test('o interesse: só particulares, só na própria, e mudá-lo não faz outra consulta', async () => {
  const m = await comContas(), ana = await m.conta('ana'), rui = await m.conta('rui'), dono = await m.lojista('dono');
  const fazer = async (cookie: string, corpo: unknown) => (await m.pedir('POST', '/conta/consultas', corpo, cookie)).json;
  const { id } = (await fazer(ana.cookie, AVALIACAO)).dados, mudar = (i: unknown, cookie = ana.cookie, de = id) => m.pedir('PUT', `/conta/consultas/${de}/interesse`, i, cookie);
  assert.deepEqual((await mudar({ intencao: 'valor' })).json.dados.interesse, { intencao: 'valor', prazo: null });
  assert.equal((await fazer(ana.cookie, { ...AVALIACAO, interesse: undefined })).dados.interesse.intencao, 'valor', 'repetir sem o dizer não o apaga');
  const outra = (await fazer(ana.cookie, { ...AVALIACAO, interesse: { intencao: 'negocio', prazo: 'imediato' } })).dados; assert.deepEqual([outra.id, outra.interesse.prazo], [id, 'imediato']);
  assert.equal((await mudar({ intencao: 'negocio' })).estado, 400); assert.equal((await mudar({ intencao: 'negocio', prazo: 'amanhã' })).estado, 400);
  assert.equal((await mudar({ intencao: 'valor' }, rui.cookie)).estado, 404); assert.equal((await mudar({ intencao: 'valor' }, dono.cookie)).estado, 404);
  assert.equal((await fazer(dono.cookie, AVALIACAO)).dados.interesse, undefined);
  const comparacao = (await fazer(ana.cookie, { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'BMW', modelo: 'serie 1' }] })).dados;
  assert.equal((await mudar({ intencao: 'valor' }, ana.cookie, comparacao.id)).estado, 404);
});
