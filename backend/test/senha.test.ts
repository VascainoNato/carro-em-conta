import test from 'node:test';
import assert from 'node:assert/strict';
import { confereSenha, erroDaSenha, hashSenha } from '../src/hooks/senha.hook.ts';
import { comContas, morada } from './apoio/contas.ts';

const SENHA = 'Volante#2026', OUTRA = 'Pneu!Novo7';
const registo = { email: 'ana@exemplo.pt', nome: 'Ana Conceição', senha: SENHA, morada, aceitaTermos: true };
type M = Awaited<ReturnType<typeof comContas>>;
const comSenha = (m: M, senha: string, email = registo.email) => m.pedir('POST', '/sessoes/senha', { email, senha });
async function porCodigo(m: M, caminho = '/contas', corpo: unknown = registo) {
  await m.db.query("update entrada set criada_em = criada_em - interval '2 minutes', minuto = minuto - 100");
  const { json } = await m.pedir('POST', caminho, corpo);
  return m.pedir('POST', '/sessoes', { entradaId: json.dados.entradaId, codigo: m.codigoDe(registo.email) });
}

test('palavra-passe: cada regra tem a sua mensagem', () => {
  const casos: [string, RegExp | undefined][] = [['Ab1!', /8 caracteres/], ['volante#2026', /maiúscula/], ['Volante#novo', /número/], ['Volante2026', /especial/], ['Conceicao#26', /nome/], ['xANA#2026x', /nome/], [SENHA, undefined], ['Órgão 7 é meu?', undefined]];
  for (const [senha, mensagem] of casos) { const e = erroDaSenha(senha, registo.nome); if (mensagem) assert.match(e ?? '', mensagem, senha); else assert.equal(e, undefined, senha); }
  assert.equal(erroDaSenha('Dosagem#26', 'Rui dos Reis'), undefined);
});
test('palavra-passe: o hash muda sempre, e sem hash nunca entra', async () => {
  const [a, b] = await Promise.all([hashSenha(SENHA), hashSenha(SENHA)]);
  assert.notEqual(a, b); assert.ok(await confereSenha(SENHA, a)); assert.ok(!await confereSenha(OUTRA, a));
  for (const vazio of [null, undefined, '']) assert.ok(!await confereSenha(SENHA, vazio));
});
test('criar conta recusa uma palavra-passe fraca, e a boa nunca fica escrita no banco', async () => {
  const m = await comContas();
  const r = await m.pedir('POST', '/contas', { ...registo, email: 'ana', senha: 'fraca' });
  assert.deepEqual(r.json.erro.campos.map((c: any) => c.campo).sort(), ['email', 'senha']); assert.equal(m.emails.length, 0);
  assert.equal((await m.pedir('POST', '/contas', { ...registo, senha: undefined })).json.erro.campos[0].campo, 'senha');
  const tudo = async () => JSON.stringify([(await m.db.query('select * from entrada')).rows, (await m.db.query('select * from conta')).rows]);
  await m.pedir('POST', '/contas', registo); assert.ok(!(await tudo()).includes(SENHA));
  const c = await porCodigo(m); assert.equal(c.json.dados.temSenha, true); assert.doesNotMatch(JSON.stringify(c.json), /scrypt/); assert.ok(!(await tudo()).includes(SENHA));
});
test('entrar com palavra-passe: a mesma resposta sem conta, sem palavra-passe ou com ela errada', async () => {
  const m = await comContas(); await porCodigo(m); const rui = await m.conta('rui');
  const certo = await comSenha(m, SENHA, ' ANA@exemplo.pt '); assert.equal(certo.estado, 200); assert.equal((await m.pedir('GET', '/conta', undefined, certo.cookie)).estado, 200);
  const semId = (r: { estado: number; json: any }) => ({ estado: r.estado, erro: { ...r.json.erro, pedidoId: '' } });
  const r = [await comSenha(m, OUTRA), await comSenha(m, OUTRA, rui.email), await comSenha(m, OUTRA, 'x@exemplo.pt')].map(semId);
  assert.equal(r[0]!.erro.codigo, 'CREDENCIAIS_INVALIDAS'); assert.deepEqual(r[1], r[0]); assert.deepEqual(r[2], r[0]);
});
test('palavras-passe e códigos errados somam-se: ao 10.º o login para, mesmo com a certa', async () => {
  const m = await comContas(); await porCodigo(m);
  for (let i = 0; i < 9; i++) assert.equal((await comSenha(m, OUTRA)).estado, 400);
  assert.equal((await comSenha(m, SENHA)).estado, 200, 'uma certa não gasta tentativas');
  assert.equal((await comSenha(m, OUTRA)).json.erro.tentarEmSegundos, 900);
  assert.equal((await comSenha(m, SENHA)).estado, 429);
});
test('quem está suspenso não entra com a palavra-passe, e só o sabe com a certa', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono);
  await m.pedir('PUT', `/loja/colaboradores/${rita.id}/acesso`, { ativo: false }, dono.cookie);
  assert.equal((await comSenha(m, OUTRA, rita.email)).json.erro.codigo, 'CREDENCIAIS_INVALIDAS');
  const r = await comSenha(m, SENHA, rita.email); assert.equal(r.json.erro.codigo, 'ACESSO_SUSPENSO'); assert.equal(r.cookie, '');
});
test('mudar a palavra-passe pede a antiga e fecha as outras sessões', async () => {
  const m = await comContas(); await porCodigo(m);
  const a = (await comSenha(m, SENHA)).cookie, b = (await comSenha(m, SENHA)).cookie;
  const mudar = (c: object, cookie = a) => m.pedir('PUT', '/conta/senha', c, cookie);
  assert.equal((await mudar({ senha: OUTRA }, '')).estado, 401);
  assert.deepEqual((await mudar({ senha: OUTRA })).json.erro.campos[0].campo, 'atual');
  assert.match((await mudar({ senha: OUTRA, atual: 'Errada#1' })).json.erro.campos[0].mensagem, /atual não está certa/);
  assert.match((await mudar({ senha: 'Ana#20266', atual: SENHA })).json.erro.campos[0].mensagem, /nome/);
  assert.equal((await mudar({ senha: OUTRA, atual: SENHA })).estado, 200);
  assert.equal((await m.pedir('GET', '/conta', undefined, a)).estado, 200); assert.equal((await m.pedir('GET', '/conta', undefined, b)).estado, 401);
  assert.equal((await comSenha(m, SENHA)).estado, 400); assert.equal((await comSenha(m, OUTRA)).estado, 200);
});
test('quem se esqueceu entra com um código e define outra, mas só nos primeiros 15 minutos', async () => {
  const m = await comContas(); await porCodigo(m);
  const { cookie } = await porCodigo(m, '/sessoes/codigos', { email: registo.email });
  await m.db.query("update sessao set criada_em = now() - interval '16 minutes'");
  assert.equal((await m.pedir('PUT', '/conta/senha', { senha: OUTRA }, cookie)).estado, 400);
  await m.db.query('update sessao set criada_em = now()');
  assert.equal((await m.pedir('PUT', '/conta/senha', { senha: OUTRA }, cookie)).estado, 200);
  assert.equal((await comSenha(m, OUTRA)).estado, 200);
  // Uma conta antiga, ainda sem palavra-passe, define a primeira sem lhe pedirem nenhuma.
  const rui = await m.conta('rui');
  assert.equal((await m.pedir('GET', '/conta', undefined, rui.cookie)).json.dados.temSenha, false);
  assert.equal((await m.pedir('PUT', '/conta/senha', { senha: OUTRA }, rui.cookie)).json.dados.temSenha, true);
});
