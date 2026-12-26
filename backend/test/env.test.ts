import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { lerCsv } from '../src/coletor/csv.ts';
import { lerEnv } from '../src/config/env.ts';
import { SEM_IP_VEZES } from '../src/config/conta.ts';
import { tratarErros } from '../src/middlewares/erros.ts';
import { limitarIp } from '../src/middlewares/limitarIp.ts';

const base = {
  AMBIENTE: 'real', DATABASE_URL: 'postgres://app:app@localhost:5433/carros', SITE_URL: 'http://localhost:3100', SMTP_URL: 'smtp://localhost:1025',
  CORREIO_DE: 'CarroEmConta <a@exemplo.pt>', RECUPERACAO_PARA: 'a@exemplo.pt', CODIGO_SEGREDO: 's'.repeat(32),
};
const publico = { ...base, SITE_URL: 'https://carroemconta.pt', DATABASE_URL: 'postgres://app:forte@bd.interno:5432/carros', PROXY_INDICA_IP: 'sim' };

test('neste computador e em público, a configuração certa arranca', () => {
  assert.equal(lerEnv(base).PROXY_INDICA_IP, 'nao'); assert.equal(lerEnv(publico).SITE_URL, publico.SITE_URL);
  assert.ok(lerEnv({ ...base, AMBIENTE: 'qa', CODIGO_SEGREDO: `qa-${base.CODIGO_SEGREDO}` }));
});
test('uma configuração insegura não arranca, e o erro nunca mostra o valor', () => {
  const casos: [string, NodeJS.ProcessEnv][] = [
    ['SITE_URL', { ...publico, SITE_URL: 'http://carroemconta.pt' }],
    ['SITE_URL', { ...publico, SITE_URL: 'http://localhost.exemplo.pt' }],
    ['PROXY_INDICA_IP', { ...publico, PROXY_INDICA_IP: 'nao' }],
    ['DATABASE_URL', { ...publico, DATABASE_URL: 'postgres://app:app@bd.interno/carros' }],
    ['DATABASE_URL', { ...publico, DATABASE_URL: 'postgres://app@bd.interno/carros' }],
    ['CODIGO_SEGREDO', { ...base, CODIGO_SEGREDO: `qa-${base.CODIGO_SEGREDO}` }],
    ['CODIGO_SEGREDO', { ...base, AMBIENTE: 'qa' }],
  ];
  for (const [campo, env] of casos)
    assert.throws(() => lerEnv(env), (e: Error) => e.message.includes(campo) && !e.message.includes(env.CODIGO_SEGREDO!) && !e.message.includes('bd.interno'), campo);
});
test('sem IP fiável, o limite continua ligado e é um só para todos', async t => {
  const app = express(); app.get('/', limitarIp(1, false), (_q, r) => { r.end(); });
  app.use(tratarErros);
  const s = app.listen(0); t.after(() => s.close()); await new Promise(r => s.once('listening', r));
  // Inventar um IP diferente em cada pedido não ajuda.
  const pedir = (n: number) => fetch(`http://127.0.0.1:${(s.address() as any).port}`, { headers: { 'x-forwarded-for': `10.0.0.${n}` } }).then(r => r.status);
  for (let n = 0; n < SEM_IP_VEZES; n++) assert.equal(await pedir(n), 200);
  assert.equal(await pedir(99), 429);
});
test('uma ligação do CSV que não seja http(s) fica de fora', () => {
  const url = (u: string) => lerCsv(`id;url;titulo;preco\n1;${u};Carro;5000`)[0]!.url;
  assert.equal(url('javascript:alert(1)'), ''); assert.equal(url('https://exemplo.pt/1'), 'https://exemplo.pt/1');
});
