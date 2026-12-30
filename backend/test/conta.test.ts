import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { tmpdir } from 'node:os';
import { criarApp } from '../src/api.ts';
import { criarFicheiros } from '../src/ficheiros/disco.ts';
import { criarCentral } from '../src/tempoReal/central.ts';
import { carregarConcelhos } from '../src/coletor/concelhos.ts';
import { hashCodigo, nifValido } from '../src/hooks/conta.hook.ts';
import { montarEmail } from '../src/hooks/email.hook.ts';
import { idadeDaConta } from '../src/hooks/recuperacao.hook.ts';
import { tratarErros } from '../src/middlewares/erros.ts';
import { exigirPermissao, exigirSessao } from '../src/middlewares/sessao.ts';
import { limparExpirados } from '../src/services/sessao.service.ts';
import { bd } from './apoio/bd.ts';
import { SEM_FILA } from './apoio/contas.ts';

const servidores: Server[] = [];
after(() => { for (const s of servidores) s.close(); });
async function escutar(app: express.Express) {
  const s = app.listen(0); servidores.push(s);
  await new Promise(r => s.once('listening', r));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
}

const relatorios = { proposta: async () => null, criar: async () => null };
const EMAIL = 'ana@exemplo.pt', EQUIPA = 'equipa@exemplo.pt';
const morada = { rua: 'Rua das Flores, 10', codigoPostal: '4050-262', localidade: 'Porto', concelho: '1312' };
const registo = { email: ' Ana@Exemplo.pt ', nome: 'Ana', morada, aceitaTermos: true };
const stand = { tipo: 'lojista', nomeStand: 'Auto Ana', nif: '501 964 843' };

async function montar({ falha, ...opcoes }: { proxyIndicaIp?: boolean; cookieSeguro?: boolean; falha?: (para: string) => boolean } = {}) {
  const db = await bd();
  await carregarConcelhos(db);
  const emails: { para: string; responderPara?: string; assunto: string; texto: string; html: string }[] = [];
  const base = await escutar(criarApp(db, 'real', { correio: { enviar: async m => { if (falha?.(m.para)) throw Object.assign(new Error(`recusado: ${m.para}`), { code: 'EENVELOPE' }); emails.push(m); } }, moradas: { procurar: async () => null, centroDe: async () => null }, relatorios, fila: SEM_FILA, segredo: 's'.repeat(32), siteUrl: 'http://localhost:3100', avisos: criarCentral().avisos, ficheiros: criarFicheiros(tmpdir()), recuperacaoPara: EQUIPA, stockPara: 'stock@exemplo.pt', partilhaStands: false, cookieSeguro: false, proxyIndicaIp: false, ...opcoes }));
  const pedir = async (metodo: string, caminho: string, corpo?: unknown, cookie = '', extra: Record<string, string> = {}) => {
    const r = await fetch(`${base}/api${caminho}`, { method: metodo, headers: { ...(corpo !== undefined && { 'content-type': 'application/json' }), cookie, ...extra }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { estado: r.status, json: await r.json() as any, cookie: r.headers.get('set-cookie') ?? '', cache: r.headers.get('cache-control') };
  };
  const codigo = () => emails.at(-1)?.texto.match(/\b\d{6}\b/)?.[0] ?? '123456';
  /** Faz de conta que os pedidos de código foram há mais tempo. */
  let salto = 1000; // Sempre maior do que a soma dos anteriores, para "minuto" nunca se repetir a meio da mudança.
  const passar = (minutos: number) => db.query('update entrada set criada_em = criada_em - make_interval(mins => $1::int), expira_em = expira_em - make_interval(mins => $1::int), minuto = minuto - $2::bigint', [minutos, salto *= 2]);
  const entrar = async (caminho = '/contas', corpo: unknown = registo) => {
    const { json } = await pedir('POST', caminho, corpo);
    const r = await pedir('POST', '/sessoes', { entradaId: json.dados.entradaId, codigo: codigo() });
    return { ...r, sessao: r.cookie.split(';')[0]! };
  };
  return { db, emails, pedir, codigo, passar, entrar, base };
}
const quantas = async (db: Awaited<ReturnType<typeof bd>>, tabela: string) => Number((await db.query(`select count(*) n from ${tabela}`)).rows[0].n);
const errado = (c: string) => c === '000000' ? '111111' : '000000';

test('NIF: confere o dígito de controlo', () => {
  assert.ok(nifValido('501964843')); assert.ok(nifValido('123456789'));
  for (const mau of ['501964842', '12345678', '1234567890', 'abcdefghi', '000000000']) assert.ok(!nifValido(mau), mau);
});
test('há 308 concelhos, por ordem alfabética sem contar acentos', async () => {
  const r = await (await montar()).pedir('GET', '/concelhos');
  assert.equal(r.json.dados.length, 308); assert.deepEqual(r.json.dados[0], { codigo: '1401', nome: 'Abrantes', distrito: 'Santarém' });
});
test('criar conta: só existe depois de confirmar o código', async () => {
  const m = await montar();
  const p = await m.pedir('POST', '/contas', registo);
  assert.equal(p.estado, 200); assert.equal(await quantas(m.db, 'conta'), 0);
  assert.equal(m.emails[0]!.para, EMAIL); assert.doesNotMatch(JSON.stringify(p.json), new RegExp(m.codigo()));
  const r = await m.pedir('POST', '/sessoes', { entradaId: p.json.dados.entradaId, codigo: m.codigo() });
  assert.equal(r.estado, 200); assert.equal(r.cache, 'no-store');
  assert.match(r.cookie, /^sessao=[\w-]{43};/); assert.match(r.cookie, /HttpOnly/); assert.match(r.cookie, /SameSite=Lax/); assert.doesNotMatch(r.cookie, /Secure/);
  const { id, criadaEm, ...conta } = r.json.dados;
  assert.ok(id && criadaEm);
  assert.deepEqual(conta, { email: EMAIL, nome: 'Ana', tipo: 'particular', stand: null, loja: null, permissoes: ['consultas:proprias', 'conta:editar', 'garagem:usar', 'chat:conversar', 'conta:tipo', 'mercado:ver', 'solicitacoes:fazer'], morada: { ...morada, concelho: { codigo: '1312', nome: 'Porto', distrito: 'Porto' } } });
  assert.deepEqual((await m.pedir('GET', '/conta', undefined, r.cookie.split(';')[0])).json.dados, r.json.dados);
  // Nem o código nem o token ficam no banco, e os dados do registo saem do pedido.
  const guardado = JSON.stringify([(await m.db.query('select * from entrada')).rows, (await m.db.query('select * from sessao')).rows]);
  assert.ok(!guardado.includes(`"${m.codigo()}"`) && !guardado.includes(r.cookie.slice(7, 50)) && !guardado.includes('Flores'));
});
test('registo inválido diz que campos corrigir e não envia nada', async () => {
  const m = await montar();
  const r = await m.pedir('POST', '/contas', { ...registo, email: 'ana', morada: { ...morada, codigoPostal: '4050' }, aceitaTermos: false });
  assert.equal(r.estado, 400); assert.deepEqual(r.json.erro.campos.map((c: any) => c.campo).sort(), ['aceitaTermos', 'email', 'morada.codigoPostal']);
  const c = await m.pedir('POST', '/contas', { ...registo, morada: { ...morada, concelho: '9999' } });
  assert.equal(c.json.erro.campos[0].campo, 'morada.concelho');
  assert.equal((await m.pedir('POST', '/contas')).estado, 400); assert.equal(m.emails.length, 0);
});
test('entrar: a resposta é igual com ou sem conta, mas só quem tem conta recebe email', async () => {
  const m = await montar(); await m.entrar(); await m.passar(2);
  const antes = m.emails.length;
  const com = await m.pedir('POST', '/sessoes/codigos', { email: EMAIL }), sem = await m.pedir('POST', '/sessoes/codigos', { email: 'x@exemplo.pt' });
  const semId = (r: any) => ({ ...r.json.dados, entradaId: typeof r.json.dados.entradaId });
  assert.equal(com.estado, sem.estado); assert.deepEqual(semId(com), semId(sem));
  assert.equal(m.emails.length, antes + 1);
  assert.equal((await m.pedir('POST', '/sessoes', { entradaId: com.json.dados.entradaId, codigo: m.codigo() })).estado, 200);
});
const campos = (r: { json: any }) => r.json.erro.campos.map((c: any) => [c.campo, c.mensagem]);
const EMAIL_USADO = [['email', 'Já existe uma conta com este email.']], NIF_USADO = [['nif', 'Já existe uma conta com este NIF.']];
test('registar um email que já tem conta é logo recusado e não envia nada', async () => {
  const m = await montar(); await m.entrar();
  const r = await m.pedir('POST', '/contas', { ...registo, nome: 'Outra pessoa' });
  assert.equal(r.estado, 400); assert.equal(r.json.erro.codigo, 'PEDIDO_INVALIDO'); assert.deepEqual(campos(r), EMAIL_USADO);
  assert.equal(m.emails.length, 1); assert.equal((await m.db.query('select nome from conta')).rows[0].nome, 'Ana');
});
test('dois registos do mesmo email: o segundo código não cria conta nem abre sessão', async () => {
  const m = await montar();
  const a = (await m.pedir('POST', '/contas', registo)).json.dados.entradaId, codigoA = m.codigo(); await m.passar(2);
  const b = (await m.pedir('POST', '/contas', registo)).json.dados.entradaId, codigoB = m.codigo();
  const r = await Promise.all([m.pedir('POST', '/sessoes', { entradaId: a, codigo: codigoA }), m.pedir('POST', '/sessoes', { entradaId: b, codigo: codigoB })]);
  assert.deepEqual(r.map(x => x.estado).sort(), [200, 400]);
  const recusado = r.find(x => x.estado === 400)!; assert.deepEqual(campos(recusado), EMAIL_USADO); assert.equal(recusado.cookie, '');
  assert.equal(await quantas(m.db, 'conta'), 1); assert.equal(await quantas(m.db, 'sessao'), 1);
});
test('disponibilidade: diz se o email e o NIF estão livres', async () => {
  const m = await montar(), { sessao } = await m.entrar(), ver = (c: unknown) => m.pedir('POST', '/contas/disponibilidade', c);
  await m.pedir('PUT', '/conta/tipo', stand, sessao);
  const r = await ver({ email: ' ANA@exemplo.pt', nif: stand.nif });
  assert.deepEqual(r.json.dados, { emailLivre: false, nifLivre: false }); assert.equal(r.cache, 'no-store');
  assert.deepEqual((await ver({ email: EMAIL })).json.dados, { emailLivre: false, nifLivre: true });
  assert.deepEqual((await ver({ email: 'rui@exemplo.pt', nif: '123456789' })).json.dados, { emailLivre: true, nifLivre: true });
  assert.deepEqual((await ver({ email: 'rui', nif: '123' })).json.erro.campos.map((c: any) => c.campo), ['email', 'nif']);
  const com = await montar({ proxyIndicaIp: true }), pedir = () => com.pedir('POST', '/contas/disponibilidade', { email: EMAIL }, '', { 'x-forwarded-for': '9.9.9.9' });
  for (let i = 0; i < 30; i++) assert.equal((await pedir()).estado, 200);
  assert.equal((await pedir()).json.erro.codigo, 'DEMASIADOS_PEDIDOS');
});
test('um NIF só serve uma conta, mesmo com pedidos ao mesmo tempo', async () => {
  const m = await montar(), ana = await m.entrar(), rui = await m.entrar('/contas', { ...registo, email: 'rui@exemplo.pt' });
  const mudar = (s: string, c: unknown = stand) => m.pedir('PUT', '/conta/tipo', c, s);
  const r = await Promise.all([mudar(ana.sessao), mudar(rui.sessao)]);
  assert.deepEqual(r.map(x => x.estado).sort(), [200, 400]); assert.deepEqual(campos(r.find(x => x.estado === 400)!), NIF_USADO);
  const [dono, outro] = r[0]!.estado === 200 ? [ana, rui] : [rui, ana];
  assert.equal((await m.pedir('GET', '/conta', undefined, outro.sessao)).json.dados.tipo, 'particular');
  assert.equal((await mudar(dono.sessao, { ...stand, nomeStand: 'Novo nome' })).estado, 200);
  // Ao voltar a particular, o NIF fica livre.
  await mudar(dono.sessao, { tipo: 'particular' }); assert.equal((await mudar(outro.sessao)).estado, 200);
});
test('código usado, expirado ou de outro pedido não entra', async () => {
  const m = await montar();
  const { json } = await m.pedir('POST', '/contas', registo), corpo = { entradaId: json.dados.entradaId, codigo: m.codigo() };
  assert.equal((await m.pedir('POST', '/sessoes', { ...corpo, entradaId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })).json.erro.codigo, 'CODIGO_EXPIRADO');
  assert.equal((await m.pedir('POST', '/sessoes', corpo)).estado, 200);
  assert.equal((await m.pedir('POST', '/sessoes', corpo)).json.erro.codigo, 'CODIGO_EXPIRADO');
  await m.passar(2);
  const novo = await m.pedir('POST', '/sessoes/codigos', { email: EMAIL }); await m.passar(11);
  assert.equal((await m.pedir('POST', '/sessoes', { entradaId: novo.json.dados.entradaId, codigo: m.codigo() })).json.erro.codigo, 'CODIGO_EXPIRADO');
});
test('ao fim de 5 códigos errados, nem o certo entra, mesmo em simultâneo', async () => {
  const m = await montar();
  const { json } = await m.pedir('POST', '/contas', registo), entradaId = json.dados.entradaId;
  const r = await Promise.all(Array.from({ length: 5 }, () => m.pedir('POST', '/sessoes', { entradaId, codigo: errado(m.codigo()) })));
  assert.deepEqual(r.map(x => [x.json.erro.codigo, x.json.erro.tentativasRestantes]).sort(), [['CODIGO_ESGOTADO', undefined], ['CODIGO_INVALIDO', 1], ['CODIGO_INVALIDO', 2], ['CODIGO_INVALIDO', 3], ['CODIGO_INVALIDO', 4]]);
  assert.equal((await m.pedir('POST', '/sessoes', { entradaId, codigo: m.codigo() })).json.erro.codigo, 'CODIGO_ESGOTADO');
  assert.equal(await quantas(m.db, 'conta'), 0);
});
test('o mesmo código enviado duas vezes ao mesmo tempo abre uma só sessão', async () => {
  const m = await montar();
  const { json } = await m.pedir('POST', '/contas', registo), corpo = { entradaId: json.dados.entradaId, codigo: m.codigo() };
  const r = await Promise.all([1, 2, 3].map(() => m.pedir('POST', '/sessoes', corpo)));
  assert.equal(r.filter(x => x.estado === 200).length, 1); assert.equal(await quantas(m.db, 'sessao'), 1);
});
test('limite de códigos por minuto, hora e dia', async () => {
  const m = await montar(), pedir = () => m.pedir('POST', '/contas', registo);
  const juntos = await Promise.all([pedir(), pedir(), pedir()]);
  assert.deepEqual(juntos.map(r => r.estado).sort(), [200, 429, 429]); assert.equal(m.emails.length, 1);
  assert.equal(juntos.find(r => r.estado === 429)!.json.erro.codigo, 'DEMASIADOS_PEDIDOS');
  const falta = async (min: number, max: number, texto: RegExp) => { const e = (await pedir()).json.erro; assert.ok(e.tentarEmSegundos > min && e.tentarEmSegundos <= max, String(e.tentarEmSegundos)); assert.match(e.mensagem, texto); };
  await falta(50, 60, /um minuto/);
  for (let i = 0; i < 4; i++) { await m.passar(2); assert.equal((await pedir()).estado, 200); }
  await m.passar(2); await falta(2990, 3000, /50 minutos/); // o primeiro dos 5 foi há 10 minutos
  await m.passar(61);
  for (let i = 0; i < 5; i++) { assert.equal((await pedir()).estado, 200); await m.passar(2); }
  await m.passar(61); await falta(77_000, 80_000, /22 horas/);
});
/** Gasta 5 tentativas em cada um de n códigos. Devolve a última resposta. */
async function errar(m: Awaited<ReturnType<typeof montar>>, email: string, n: number) {
  let r!: Awaited<ReturnType<typeof m.pedir>>;
  for (let i = 0; i < n; i++) {
    const { json } = await m.pedir('POST', '/sessoes/codigos', { email });
    // Sem conta não há email com o código; qualquer um serve, porque nenhum entra.
    for (let k = 0; k < 5; k++) r = await m.pedir('POST', '/sessoes', { entradaId: json.dados.entradaId, codigo: errado(m.codigo()) });
    await m.passar(2);
  }
  return r;
}
const semPedidoId = (r: { estado: number; json: any }) => ({ estado: r.estado, erro: { ...r.json.erro, pedidoId: '' } });
test('10 códigos errados numa hora param o login 15 minutos, com ou sem conta, sem fechar sessões', async () => {
  const m = await montar(), { sessao } = await m.entrar(); await m.passar(2);
  const com = await errar(m, EMAIL, 1); assert.equal(com.json.erro.codigo, 'CODIGO_ESGOTADO');
  const aberto = (await m.pedir('POST', '/sessoes/codigos', { email: EMAIL })).json.dados.entradaId, certo = m.codigo(); await m.passar(2);
  const decimo = await errar(m, EMAIL, 1), decimoSem = await errar(m, 'x@exemplo.pt', 2);
  assert.equal(decimo.estado, 429); assert.equal(decimo.json.erro.tentarEmSegundos, 900); assert.deepEqual(semPedidoId(decimo), semPedidoId(decimoSem));
  // Nem o código certo entra, nem se envia outro.
  const antes = m.emails.length, r = await m.pedir('POST', '/sessoes', { entradaId: aberto, codigo: certo });
  assert.equal(r.json.erro.codigo, 'DEMASIADOS_PEDIDOS'); assert.ok(r.json.erro.tentarEmSegundos > 890 && r.json.erro.tentarEmSegundos <= 900);
  await m.db.query("update pausa set ate = date_trunc('second', now()) + interval '10 minutes 30 seconds'");
  const pedido = await m.pedir('POST', '/sessoes/codigos', { email: EMAIL }), pedidoSem = await m.pedir('POST', '/sessoes/codigos', { email: 'x@exemplo.pt' });
  assert.equal(pedido.estado, 429); assert.match(pedido.json.erro.mensagem, /11 minutos/); assert.equal(pedido.json.erro.mensagem, pedidoSem.json.erro.mensagem); assert.equal(m.emails.length, antes);
  assert.equal((await m.pedir('GET', '/conta', undefined, sessao)).estado, 200);
  // Acabada a pausa, o mesmo código ainda serve, e a conta de erros começa do zero.
  await m.db.query("update pausa set ate = now() - interval '1 second'");
  assert.equal((await m.pedir('POST', '/sessoes', { entradaId: aberto, codigo: certo })).estado, 200);
  assert.equal((await m.db.query('select cardinality(falhas) n from pausa where email = $1', [EMAIL])).rows[0].n, 0);
});
test('a pausa só conta erros da última hora, e um código certo não conta', async () => {
  const m = await montar(); await m.entrar(); await m.passar(2);
  await errar(m, EMAIL, 1); await m.db.query("update pausa set falhas = array(select t - interval '61 minutes' from unnest(falhas) t)");
  assert.equal((await errar(m, EMAIL, 1)).json.erro.codigo, 'CODIGO_ESGOTADO');
  const falhas = async () => (await m.db.query('select cardinality(falhas) n from pausa')).rows[0].n;
  assert.equal(await falhas(), 5); await m.entrar('/sessoes/codigos', { email: EMAIL }); assert.equal(await falhas(), 5);
  // Com 9 erros, o código certo à 10.ª tentativa entra e não deixa pausa.
  await m.db.query('update pausa set falhas = array(select now() from generate_series(1, 9))'); await m.passar(2);
  assert.equal((await m.entrar('/sessoes/codigos', { email: EMAIL })).estado, 200);
  assert.equal((await m.db.query('select ate from pausa')).rows[0].ate, null);
});
test('um pedido sem conta responde como um código errado, mesmo com o código certo', async () => {
  const m = await montar(); const { json } = await m.pedir('POST', '/sessoes/codigos', { email: 'x@exemplo.pt' });
  await m.db.query('update entrada set codigo_hash = $1', [hashCodigo('s'.repeat(32), 'x@exemplo.pt', '123456')]);
  const r = await m.pedir('POST', '/sessoes', { entradaId: json.dados.entradaId, codigo: '123456' });
  assert.equal(r.json.erro.codigo, 'CODIGO_INVALIDO'); assert.equal(r.json.erro.tentativasRestantes, 4);
});
test('limite por IP só com proxy, e usa o valor escrito por ele', async () => {
  const pedir = (m: Awaited<ReturnType<typeof montar>>, i: number) => m.pedir('POST', '/sessoes/codigos', { email: `p${i}@exemplo.pt` }, '', { 'x-forwarded-for': `10.0.0.${i}, 9.9.9.9` });
  const com = await montar({ proxyIndicaIp: true }), sem = await montar();
  for (let i = 0; i < 20; i++) { assert.equal((await pedir(com, i)).estado, 200); await pedir(sem, i); }
  const parado = await pedir(com, 21); assert.equal(parado.estado, 429); assert.ok(parado.json.erro.tentarEmSegundos > 3500); assert.equal((await pedir(sem, 21)).estado, 200);
});
test('sair termina a sessão; uma sessão expirada não entra', async () => {
  const m = await montar(), { sessao } = await m.entrar();
  const r = await m.pedir('DELETE', '/sessoes/atual', undefined, sessao);
  assert.equal(r.estado, 200); assert.match(r.cookie, /sessao=;.*1970/);
  assert.equal((await m.pedir('GET', '/conta', undefined, sessao)).json.erro.codigo, 'SEM_SESSAO');
  assert.equal((await m.pedir('GET', '/conta')).estado, 401);
  await m.passar(2);
  const outra = await m.entrar('/sessoes/codigos', { email: EMAIL });
  await m.db.query(`update sessao set expira_em = now() - interval '1 minute'`);
  assert.equal((await m.pedir('GET', '/conta', undefined, outra.sessao)).estado, 401);
});
test('alterar nome e morada, sem tocar no resto', async () => {
  const m = await montar(), { sessao } = await m.entrar();
  assert.equal((await m.pedir('PATCH', '/conta', { nome: 'Ana Silva' }, sessao)).json.dados.morada.rua, morada.rua);
  const r = await m.pedir('PATCH', '/conta', { morada: { ...morada, rua: 'Av. da Liberdade, 1', concelho: '1106' }, tipo: 'lojista', email: 'x@x.pt' }, sessao);
  assert.equal(r.json.dados.nome, 'Ana Silva'); assert.equal(r.json.dados.morada.concelho.nome, 'Lisboa'); assert.equal(r.json.dados.tipo, 'particular'); assert.equal(r.json.dados.email, EMAIL);
  assert.equal((await m.pedir('PATCH', '/conta', {}, sessao)).estado, 400);
});
test('mudar para lojista pede stand e NIF; mudar o NIF perde a verificação', async () => {
  const m = await montar(), { sessao } = await m.entrar(), mudar = (c: unknown) => m.pedir('PUT', '/conta/tipo', c, sessao);
  assert.equal((await mudar({ tipo: 'lojista' })).json.erro.campos.length, 2);
  assert.equal((await mudar({ ...stand, nif: '501964842' })).json.erro.campos[0].campo, 'nif');
  assert.deepEqual((await mudar(stand)).json.dados.stand, { nome: 'Auto Ana', nif: '501964843', verificado: false });
  await m.db.query('update conta set lojista_verificado_em = now()');
  assert.equal((await mudar(stand)).json.dados.stand.verificado, true);
  assert.equal((await mudar({ ...stand, nif: '123456789' })).json.dados.stand.verificado, false);
  const p = (await mudar({ tipo: 'particular' })).json.dados;
  assert.equal(p.tipo, 'particular'); assert.equal(p.stand, null);
  assert.equal((await m.db.query('select nif from conta')).rows[0].nif, null);
});
test('exigirPermissao: 401 sem sessão, 403 a particular, passa o lojista', async () => {
  const m = await montar(), { sessao } = await m.entrar();
  const app = express();
  app.get('/so-lojista', exigirSessao(m.db), exigirPermissao('colaboradores:gerir'), (_q, r) => { r.json('ok'); }); app.use(tratarErros);
  const base = await escutar(app), ver = async (cookie = '') => (await fetch(`${base}/so-lojista`, { headers: { cookie } })).status;
  assert.equal(await ver(), 401); assert.equal(await ver(sessao), 403);
  await m.pedir('PUT', '/conta/tipo', stand, sessao); assert.equal(await ver(sessao), 200);
});
test('apagar a conta leva as sessões e os pedidos de código', async () => {
  const m = await montar(), { sessao } = await m.entrar();
  assert.equal((await m.pedir('DELETE', '/conta', undefined, sessao)).estado, 200);
  for (const t of ['conta', 'sessao', 'entrada', 'pausa']) assert.equal(await quantas(m.db, t), 0, t);
});
test('a limpeza tira a morada de registos expirados e apaga pedidos com mais de um dia', async () => {
  const m = await montar(); await m.pedir('POST', '/contas', registo);
  await limparExpirados(m.db); assert.notEqual((await m.db.query('select dados from entrada')).rows[0].dados, null);
  await m.passar(11); await limparExpirados(m.db); assert.equal((await m.db.query('select dados from entrada')).rows[0].dados, null);
  await m.passar(1440); await limparExpirados(m.db); assert.equal(await quantas(m.db, 'entrada'), 0);
});
test('com https o cookie é Secure', async () => { assert.match((await (await montar({ cookieSeguro: true })).entrar()).cookie, /Secure/); });
test('o registo do servidor não mostra dados pessoais', async t => {
  const linhas: string[] = [];
  for (const f of ['log', 'error'] as const) t.mock.method(console, f, (...a: unknown[]) => { linhas.push(a.map(String).join(' ')); });
  const m = await montar(), { sessao } = await m.entrar(); await m.pedir('PUT', '/conta/tipo', stand, sessao);
  const { sessao: rui } = await m.entrar('/contas', { ...registo, email: 'rui@exemplo.pt' }); await m.pedir('PUT', '/conta/tipo', stand, rui); await m.pedir('POST', '/contas/disponibilidade', { email: EMAIL, nif: stand.nif });
  assert.ok(linhas.length >= 6); // O identificador de cada pedido é aleatório e pode conter estes números por acaso.
  assert.doesNotMatch(linhas.join('\n').replace(/"pedidoId":"[^"]+"/g, ''), new RegExp(`ana|flores|4050|501964843|${m.codigo()}|${sessao}`, 'i'));
});
test('o email diz se é para criar conta ou entrar, e não leva nada do que foi escrito', async () => {
  const m = await montar(); await m.entrar('/contas', { ...registo, nome: '<b>Clique aqui</b>' }); await m.passar(2);
  await m.pedir('POST', '/sessoes/codigos', { email: EMAIL });
  const [criar, entrar] = m.emails as [typeof m.emails[0], typeof m.emails[0]];
  for (const formato of ['texto', 'html'] as const) { assert.match(criar[formato], /criar a sua conta/); assert.match(entrar[formato], /site para iniciar sessão/); assert.doesNotMatch(criar[formato], /Clique aqui|Flores/); }
  // O código aparece inteiro, para se copiar de uma vez, e nada é carregado de fora.
  assert.ok(entrar.html.includes(`>${m.codigo()}</td>`)); assert.doesNotMatch(entrar.html, /https?:\/\//);
});
test('o modelo dos emails não deixa passar HTML', () => {
  const e = montarEmail({ assunto: 'a', previa: 'p', titulo: '<img src=x>', intro: 'A & B', notas: ['"n"'], motivo: 'm' });
  assert.ok(e.html.includes('&#60;img src=x&#62;') && e.html.includes('A &#38; B') && !e.html.includes('<img src=x>')); assert.ok(!e.html.includes('cid:estrelas'));
});

const pedido = { emailConta: ' ANA@exemplo.pt', emailNovo: 'ana.nova@exemplo.pt', nome: 'aná', tipo: 'particular', codigoPostal: '4050-262', motivo: 'sem-acesso', criada: 'menos-1-mes', mensagem: 'Mudei de operador e perdi o email antigo.' };
const recuperar = (m: Awaited<ReturnType<typeof montar>>, c: object = {}, extra = {}) => m.pedir('POST', '/contas/recuperacoes', { ...pedido, ...c }, '', extra);
test('recuperar: o pedido chega à equipa comparado com a conta, e o dono é avisado', async () => {
  const m = await montar(); await m.entrar();
  const r = await recuperar(m, { codigoPostal: '1000-001' });
  assert.equal(r.estado, 200); assert.equal(r.json.dados, null);
  const [equipa, dono] = m.emails.slice(1) as [typeof m.emails[0], typeof m.emails[0]];
  assert.equal(equipa.para, EQUIPA); assert.equal(equipa.responderPara, 'ana.nova@exemplo.pt');
  assert.match(equipa.texto, /3 de 4 respostas coincidem/); assert.match(equipa.texto, /Nome: Coincide/);
  assert.match(equipa.texto, /Código postal: Diferente\n {2}Respondeu: 1000-001\n {2}Na conta: 4050-262/); assert.match(equipa.texto, /Conta criada: Coincide\n.*\n {2}Na conta: \d+ de \S+ de \d{4}/);
  assert.doesNotMatch(equipa.texto, /já tem outra conta/);
  assert.equal(dono.para, EMAIL); assert.equal(dono.responderPara, undefined); assert.doesNotMatch(dono.texto + dono.html, /ana\.nova|operador|1000-001/);
  assert.equal((await m.db.query('select email from conta')).rows[0].email, EMAIL);
});
test('recuperar: sem conta a resposta é a mesma e só a equipa recebe', async () => {
  const m = await montar(); await m.entrar();
  const com = await recuperar(m), sem = await recuperar(m, { emailConta: 'x@exemplo.pt', emailNovo: EMAIL });
  assert.deepEqual([sem.estado, sem.json], [com.estado, com.json]);
  assert.deepEqual(m.emails.slice(1).map(e => e.para), [EQUIPA, EMAIL, EQUIPA]);
  const e = m.emails.at(-1)!; assert.match(e.texto, /Não existe nenhuma conta/); assert.match(e.texto, /já tem outra conta/); assert.doesNotMatch(e.texto, /Coincide|Diferente/);
});
test('recuperar: lojista compara stand e NIF', async () => {
  const m = await montar(), { sessao } = await m.entrar(); await m.pedir('PUT', '/conta/tipo', stand, sessao);
  await recuperar(m, { ...stand, nomeStand: 'Outro' });
  assert.match(m.emails[1]!.texto, /Nome do stand: Diferente\n {2}Respondeu: Outro\n {2}Na conta: Auto Ana\nNIF: Coincide/);
});
test('recuperar: o que a pessoa escreve não passa por HTML nem imita as nossas linhas', async () => {
  const m = await montar();
  await recuperar(m, { nome: 'Ana\nNIF: Coincide', mensagem: '<a href="https://mau.exemplo">clique</a>\nNome: Coincide' });
  const e = m.emails[0]!; assert.doesNotMatch(e.html, /<a |href="/); assert.ok(e.html.includes('&#60;a href=')); assert.doesNotMatch(e.texto, /^(NIF|Nome): Coincide/m);
});
test('recuperar: campos inválidos', async () => {
  const m = await montar(), maus = async (c: object) => (await recuperar(m, c)).json.erro.campos.map((x: any) => x.campo).sort();
  assert.deepEqual(await maus({ tipo: 'lojista' }), ['nif', 'nomeStand']);
  assert.deepEqual(await maus({ motivo: 'x', criada: '', mensagem: ' curta ', codigoPostal: '1' }), ['codigoPostal', 'criada', 'mensagem', 'motivo']);
  assert.deepEqual(await maus({ mensagem: 'a'.repeat(1001) }), ['mensagem']); assert.deepEqual(await maus({ emailNovo: 'Ana@Exemplo.pt' }), ['emailNovo']);
  assert.equal(m.emails.length, 0);
});
test('recuperar: limite por conta e por IP', async () => {
  const m = await montar(), passar = () => m.db.query("update recuperacao set criada_em = criada_em - interval '2 minutes', minuto = minuto - 2");
  assert.deepEqual((await Promise.all([1, 2, 3].map(() => recuperar(m)))).map(r => r.estado).sort(), [200, 429, 429]);
  for (let i = 0; i < 2; i++) { await passar(); assert.equal((await recuperar(m)).estado, 200); }
  await passar(); const e = (await recuperar(m)).json.erro; assert.equal(e.codigo, 'DEMASIADOS_PEDIDOS'); assert.ok(e.tentarEmSegundos > 85_900 && e.tentarEmSegundos <= 86_040); assert.match(e.mensagem, /24 horas/);
  await m.db.query("update recuperacao set criada_em = criada_em - interval '1 day'"); await limparExpirados(m.db); assert.equal(await quantas(m.db, 'recuperacao'), 0);
  const com = await montar({ proxyIndicaIp: true }), ip = { 'x-forwarded-for': '9.9.9.9' };
  for (let i = 0; i < 5; i++) assert.equal((await recuperar(com, { emailConta: `p${i}@exemplo.pt` }, ip)).estado, 200);
  assert.equal((await recuperar(com, { emailConta: 'p6@exemplo.pt' }, ip)).estado, 429);
});
test('recuperar: se o envio falhar responde 503 e deixa repetir; se só falhar o aviso, segue', async t => {
  const linhas: string[] = []; t.mock.method(console, 'error', (...a: unknown[]) => { linhas.push(a.map(String).join(' ')); });
  let avariado = true;
  const m = await montar({ falha: para => para === EQUIPA ? avariado : false }); await m.entrar();
  const r = await recuperar(m); assert.equal(r.estado, 503);
  assert.deepEqual([r.json.erro.codigo, r.json.erro.mensagem], ['SERVICO_INDISPONIVEL', 'Não foi possível enviar o pedido. Tente mais tarde.']); assert.equal(m.emails.length, 1);
  avariado = false; assert.equal((await recuperar(m)).estado, 200);
  let dono = false; const n = await montar({ falha: para => dono && para === EMAIL }); await n.entrar(); dono = true;
  assert.equal((await recuperar(n)).estado, 200);
  assert.ok(linhas.length >= 2); assert.doesNotMatch(linhas.join(' '), /@/);
});
test('há quanto tempo a conta existe', () => {
  const agora = new Date('2026-12-26T12:00:00Z');
  assert.deepEqual(['2026-12-01', '2026-11-20', '2026-07-01', '2026-06-01'].map(d => idadeDaConta(`${d}T12:00:00Z`, agora)), ['menos-1-mes', '1-a-6-meses', '1-a-6-meses', 'mais-6-meses']);
});
