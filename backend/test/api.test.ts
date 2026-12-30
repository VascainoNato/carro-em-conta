import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { criarApp } from '../src/api.ts';
import { hashToken } from '../src/hooks/conta.hook.ts';
import type { Db } from '../src/types/db.types.ts';
import { bd } from './apoio/bd.ts';

const servidores: Server[] = [];
async function ligar(db: Db, cookie = '') {
  const s = criarApp(db).listen(0);
  servidores.push(s);
  await new Promise(r => s.once('listening', r));
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  return async (caminho: string, corpo?: string) => {
    const r = await fetch(base + caminho, corpo === undefined ? { headers: { cookie } } : { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: corpo });
    return { estado: r.status, id: r.headers.get('x-pedido-id'), json: await r.json() as any };
  };
}
let pedir: Awaited<ReturnType<typeof ligar>>;
before(async () => {
  const db = await bd('olx');
  await db.query("insert into concelho (codigo, nome, distrito, latitude, longitude) values ('1312', 'Porto', 'Porto', 41.1, -8.6) on conflict do nothing");
  await db.query("with c as (insert into conta (email, nome, rua, codigo_postal, localidade, concelho_codigo, termos_versao, termos_aceites_em) values ('a@exemplo.pt', 'Ana', 'Rua A, 1', '4050-262', 'Porto', '1312', 'v', now()) returning id) insert into sessao (token_hash, conta_id, expira_em) select $1, id, now() + interval '1 day' from c", [hashToken('t')]);
  pedir = await ligar(db, 'sessao=t');
});
after(() => { for (const s of servidores) s.close(); });

test('health mostra o banco e as fontes', async () => {
  const r = await pedir('/api/health');
  assert.equal(r.estado, 200);
  assert.deepEqual(r.json, { sucesso: true, dados: { api: 'ok', banco: 'ok', ambiente: 'real', fontes: [{ nome: 'olx', autorizada: true, ultimaRecolha: null }] } });
});
test('health com o banco em baixo dá 503, sem expor o detalhe', async () => {
  const semBanco = await ligar({ query: () => Promise.reject(Object.assign(new Error('connect 127.0.0.1:5433'), { code: 'ECONNREFUSED' })) });
  const r = await semBanco('/api/health');
  assert.equal(r.estado, 503); assert.equal(r.json.erro.codigo, 'BANCO_INDISPONIVEL');
  assert.equal(r.json.erro.pedidoId, r.id); assert.doesNotMatch(JSON.stringify(r.json), /5433/);
});
test('simulação usa os valores por omissão', async () => {
  const r = await pedir('/api/simulacoes', JSON.stringify({ perfil: 'lojista', operacao: 'comprar', mediana: 12900, objetivo: 1500, reparacao: 600 }));
  assert.equal(r.estado, 200); assert.equal(r.json.dados.valor, 9672);
});
test('o lucro em percentagem é só para o lojista e tem um máximo', async () => {
  const pedido = { perfil: 'lojista', operacao: 'comprar', mediana: 12900, objetivo: 15, objetivoEm: 'percentagem', reparacao: 600 };
  assert.equal((await pedir('/api/simulacoes', JSON.stringify(pedido))).json.dados.valor, 9630);
  for (const errado of [{ perfil: 'particular' }, { objetivo: 100.5 }, { objetivo: 80.5, objetivoEm: 'percentagem-venda' }]) {
    const r = await pedir('/api/simulacoes', JSON.stringify({ ...pedido, ...errado }));
    assert.equal(r.estado, 400); assert.equal(r.json.erro.campos[0].campo, 'objetivo');
  }
});
test('pedidos inválidos dizem que campo corrigir', async () => {
  const r = await pedir('/api/simulacoes', JSON.stringify({ perfil: 'lojista', operacao: 'vender', mediana: 12900, objetivo: 1500 }));
  assert.equal(r.estado, 400); assert.deepEqual(r.json.erro.campos, [{ campo: 'preco', mensagem: 'Indique quanto pagou pelo veículo' }]);
  assert.equal((await pedir('/api/simulacoes', '{')).estado, 400);
  assert.equal((await pedir('/api/nada')).json.erro.codigo, 'NAO_ENCONTRADO');
});
