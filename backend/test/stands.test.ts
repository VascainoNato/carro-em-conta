import test from 'node:test';
import assert from 'node:assert/strict';
import { guardar, registarFonte } from '../src/coletor/comparar.ts';
import { hoje } from '../src/config/datas.ts';
import { lerEnv } from '../src/config/env.ts';
import { criarEnvioAviso } from '../src/services/notificacao.service.ts';
import type { AnuncioLido } from '../src/types/anuncio.types.ts';
import type { Contas } from '../src/types/sessao.types.ts';
import { comContas, SEM_FILA } from './apoio/contas.ts';

const an = (id: number): AnuncioLido => ({ idExterno: String(id), url: 'https://x.pt', titulo: 'Mini Cooper 1.6', preco: 6000 + id * 250, ano: 2009, km: 200_000 + id * 1000, combustivel: 'gasolina', caixa: 'manual', marca: 'Mini', modelo: 'cooper' });
const entrada = { operacao: 'vender', marca: 'mini', modelo: 'cooper', ano: 2009, km: 206_000, combustivel: null, caixa: null, preco: 7777, reparacao: 0 };
/** A Ana é do Porto. Um stand fica no Porto, outro em Braga e o terceiro em Faro. */
async function montar(opcoes: Partial<Contas> = {}) {
  const pedidos: number[] = [], m = await comContas({ fila: { ...SEM_FILA, abrirAvisos: async () => async (_: unknown, n: number) => { pedidos.push(n); } }, ...opcoes });
  await registarFonte(m.db, 'a', 'teste'); await guardar(m.db, 'a', { anuncios: Array.from({ length: 9 }, (_, i) => an(i)), completa: true, nota: null }, hoje());
  const porto = await m.lojista('porto'), braga = await m.lojista('braga'), faro = await m.lojista('faro'), ana = await m.conta('ana');
  for (const [l, codigo] of [[braga, '0303'], [faro, '0805']] as const) await m.db.query('update conta set concelho_codigo = $2 where id = $1', [l.id, codigo]);
  const consultar = async (mais = {}, corpo = {}) => (await m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada: { ...entrada, ...mais }, contas: null, ...corpo }, ana.cookie)).json.dados.id as string;
  const ver = async (id: string) => (await m.pedir('GET', `/conta/consultas/${id}/stands`, undefined, ana.cookie)).json.dados, enviar = (id: string, stands: string[], quem = ana) => m.pedir('POST', `/conta/consultas/${id}/stands`, { stands }, quem.cookie);
  const sino = async (c: { cookie: string }) => ((await m.pedir('GET', '/notificacoes', undefined, c.cookie)).json.dados as any[]).filter(n => n.tipo === 'pedido-cliente');
  const preferir = (stands: string, quem = ana) => m.pedir('PATCH', '/conta/preferencias', { stands }, quem.cookie);
  return { ...m, pedidos, porto, braga, faro, ana, consultar, ver, enviar, sino, preferir };
}

test('o particular vê os stands da zona e só depois de confirmar é que o contacto segue', async () => {
  const m = await montar(), id = await m.consultar(), antes = await m.ver(id);
  assert.deepEqual([antes.preferencia, antes.stands.map((s: any) => s.nome)], ['perguntar', ['Auto porto', 'Auto braga']], 'Faro fica longe demais');
  assert.deepEqual(Object.keys(antes.stands[0]).sort(), ['concelho', 'distanciaKm', 'enviadoEm', 'id', 'nome']); assert.deepEqual(await m.sino(m.porto), []);
  const r = await m.enviar(id, [m.porto.loja, m.faro.loja]); assert.equal(r.estado, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.dados.stands.map((s: any) => s.enviadoEm !== null), [true, false]); assert.deepEqual([(await m.sino(m.braga)).length, (await m.sino(m.faro)).length], [0, 0]);
  const [n] = await m.sino(m.porto); assert.equal(n.pessoa, 'ana'); assert.deepEqual(n.dados, { carro: 'mini Cooper de 2009, 206.000 km', operacao: 'vender', concelho: 'Porto', contacto: 'ana@exemplo.pt', semelhante: null });
  // Os preços e as contas nunca saem daqui, nem por email.
  await criarEnvioAviso({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { m.emails.push(e as never); } } })(m.pedidos[0]!, false);
  const email = m.emails.at(-1) as any; assert.deepEqual([email.para, email.responderPara], ['porto@exemplo.pt', 'ana@exemplo.pt']); for (const t of [JSON.stringify(n), email.texto, email.html]) assert.doesNotMatch(t, /7\.?777|7\.?000 €/);
});
test('a mesma pessoa e modelo não repetem na mesma loja durante 7 dias', async () => {
  const m = await montar(), id = await m.consultar(); await m.enviar(id, [m.porto.loja]); await m.enviar(id, [m.porto.loja]);
  const outra = await m.consultar({ km: 150_000 }); await m.enviar(outra, [m.porto.loja]); assert.equal((await m.sino(m.porto)).length, 1);
  await m.db.query("update pedido_stand set criado_em = now() - interval '8 days'"); await m.enviar(outra, [m.porto.loja]); assert.equal((await m.sino(m.porto)).length, 2);
  // Dois cliques ao mesmo tempo são um só pedido.
  await Promise.all([m.enviar(outra, [m.braga.loja]), m.enviar(outra, [m.braga.loja])]); assert.equal((await m.sino(m.braga)).length, 1);
});
test('primeiro as do distrito com um carro semelhante, e a loja sabe qual é', async () => {
  const m = await montar(); await m.db.query("update conta set concelho_codigo = '1317' where id = $1", [m.braga.id]);
  const na = (l: typeof m.braga, carro: object) => m.pedir('POST', '/garagem', { marca: 'mini', modelo: 'cooper', ano: 2009, km: 200_000, loja: { entradaEm: hoje() }, ...carro }, l.cookie);
  await na(m.porto, { ano: 2012 }); await na(m.porto, { km: 20_000 }); assert.deepEqual((await m.ver(await m.consultar())).stands.map((s: any) => s.nome), ['Auto porto', 'Auto braga'], 'três anos ou muitos km de diferença não é semelhante');
  // Um intervalo só conta se tocar nos anos que se procuram.
  await na(m.porto, { ano: null, anoMin: 2012 }); await na(m.porto, { ano: null, anoMax: 2005 }); assert.deepEqual((await m.ver(await m.consultar())).stands.map((s: any) => s.nome), ['Auto porto', 'Auto braga']);
  await na(m.braga, { ano: null, anoMin: 2010, anoMax: 2015 }); const id = await m.consultar(), { stands } = await m.ver(id); assert.deepEqual(stands.map((s: any) => s.nome), ['Auto braga', 'Auto porto']); assert.ok(!JSON.stringify(stands).includes('2015'), 'o particular não vê a garagem da loja');
  await m.enviar(id, stands.map((s: any) => s.id)); assert.match((await m.sino(m.braga))[0].dados.semelhante, /Cooper de 2010 a 2015/); assert.equal((await m.sino(m.porto))[0].dados.semelhante, null);
});
test('sempre segue sozinha, mas não na calculadora nem nas comparações; nunca não segue', async () => {
  const m = await montar(); assert.equal((await m.preferir('talvez')).estado, 400); assert.equal((await m.preferir('sempre')).json.dados.stands, 'sempre');
  await m.consultar({}, { tipo: 'calculadora', contas: null });
  await m.pedir('POST', '/conta/consultas', { tipo: 'comparacao', modelos: [{ marca: 'mini', modelo: 'cooper', ano: 2009 }, { marca: 'mini', modelo: 'cooper', ano: 2010 }] }, m.ana.cookie); assert.equal((await m.sino(m.porto)).length, 0);
  await m.consultar(); assert.deepEqual([(await m.sino(m.porto)).length, (await m.sino(m.braga)).length, (await m.sino(m.faro)).length], [1, 1, 0]);
  assert.equal((await m.db.query('select bool_and(sozinho) s from pedido_stand')).rows[0].s, true); assert.ok((await m.db.query('select partilha_stands_em d from conta where id = $1', [m.ana.id])).rows[0].d);
  await m.preferir('nunca'); await m.db.query('delete from pedido_stand'); const id = await m.consultar({ km: 100_000 });
  assert.deepEqual(await m.ver(id), { preferencia: 'nunca', stands: [] }); assert.equal((await m.enviar(id, [m.porto.loja])).estado, 403); assert.equal((await m.sino(m.porto)).length, 1);
});
test('só para particulares, só nas próprias consultas e só com a partilha aberta', async () => {
  const m = await montar(), id = await m.consultar(), rui = await m.conta('rui');
  assert.equal((await m.pedir('GET', `/conta/consultas/${id}/stands`)).estado, 401); assert.equal((await m.enviar(id, [m.porto.loja], rui)).estado, 404); assert.equal((await m.enviar(id, [])).estado, 400);
  assert.deepEqual((await m.pedir('GET', '/conta/preferencias', undefined, m.porto.cookie)).json.dados.stands, null); assert.equal((await m.preferir('sempre', m.porto)).estado, 403);
  const todos = await m.consultar({ modelo: null }); assert.deepEqual((await m.ver(todos)).stands, []); assert.equal((await m.enviar(todos, [m.porto.loja])).estado, 400);
  // Ao apagar a conta, a loja deixa de ter o contacto no site.
  await m.enviar(id, [m.porto.loja]); await m.pedir('DELETE', '/conta', undefined, m.ana.cookie); assert.deepEqual(await m.sino(m.porto), []); assert.equal((await m.db.query('select count(*)::int n from pedido_stand')).rows[0].n, 0);
});
test('fora deste computador, a partilha está fechada até a ligarem', async () => {
  const m = await montar({ partilhaStands: false }), id = await m.consultar(); assert.deepEqual((await m.ver(id)).stands, []); assert.equal((await m.enviar(id, [m.porto.loja])).estado, 403); assert.equal((await m.preferir('sempre')).estado, 403);
  const env = { DATABASE_URL: 'postgres://x:segura@bd.exemplo.pt/x', SITE_URL: 'https://tabelauto.pt', SMTP_URL: 'smtp://x', CORREIO_DE: 'a@b.pt', RECUPERACAO_PARA: 'a@b.pt', CODIGO_SEGREDO: 's'.repeat(32), PROXY_INDICA_IP: 'sim' };
  assert.deepEqual([lerEnv({ ...env, PARTILHA_STANDS: '' }).PARTILHA_STANDS, lerEnv({ ...env, PARTILHA_STANDS: 'sim' }).PARTILHA_STANDS], [undefined, 'sim']); assert.throws(() => lerEnv({ ...env, PARTILHA_STANDS: 'talvez' }), /PARTILHA_STANDS/);
});
