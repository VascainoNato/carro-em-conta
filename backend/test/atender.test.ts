import test from 'node:test';
import assert from 'node:assert/strict';
import { entrada, montar } from './apoio/solicitacoes.ts';

type M = Awaited<ReturnType<typeof montar>>;
type Q = { cookie: string };
const pedido = (m: M, quem: Q, id: string) => m.pedir('GET', `/loja/solicitacoes/${id}`, undefined, quem.cookie);
const aceitar = (m: M, quem: Q, id: string, responsavel: string) => m.pedir('POST', `/loja/solicitacoes/${id}/aceitar`, { responsavel }, quem.cookie);
const atribuir = (m: M, quem: Q, id: string, responsavel: string) => m.pedir('PUT', `/loja/solicitacoes/${id}/responsavel`, { responsavel }, quem.cookie);
const desistir = (m: M, quem: Q, id: string) => m.pedir('POST', `/loja/solicitacoes/${id}/desistir`, {}, quem.cookie);
const simular = (m: M, quem: Q, solicitacao: string | null, mais = {}) => m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada: { ...entrada, operacao: 'comprar', preco: 6500, ...mais }, contas: { operacao: 'comprar', objetivo: 1234, reparacao: 0, preco: 6500, iva: false }, solicitacao }, quem.cookie);
const usar = (m: M, quem: Q, id: string, consulta: string) => m.pedir('POST', `/loja/solicitacoes/${id}/consulta`, { consulta }, quem.cookie);
/** Simula e responde logo com essa consulta. */
const avaliar = async (m: M, quem: Q, id: string, mais = {}) => { const r = await simular(m, quem, id, mais); if (r.estado === 200) assert.equal((await usar(m, quem, id, r.json.dados.id)).estado, 200); return r; };
const agir = (m: M, quem: Q, id: string, corpo: object) => m.pedir('POST', `/processos/${id}/acoes`, corpo, quem.cookie);
const propor = (m: M, quem: Q, id: string, mais = {}) => m.pedir('POST', `/processos/${id}/propostas`, { cliente: 'ana', email: null, preco: 6000, dias: 10, mensagem: null, ...mais }, quem.cookie);
const respostas = async (m: M) => (await m.pedir('GET', '/solicitacoes', undefined, m.ana.cookie)).json.dados[0].respostas as any[];
const fases = async (m: M) => (await m.sino(m.ana, 'solicitacao-fase')).map(n => n.dados.fase).reverse();
async function comPedido() {
  const m = await montar(), vera = await m.vendedor('vera', m.porto), gil = await m.gerente('gil', m.porto), id = (await m.enviar(await m.consultar())).json.dados.id as string;
  return { m, vera, gil, id };
}

test('ao aceitar, a loja vê o contacto, quem trata é avisado e o particular sabe que stand foi', async () => {
  const { m, vera, id } = await comPedido(); assert.equal((await pedido(m, m.porto, id)).json.dados.contacto, null); const antes = m.porEmail.length;
  const r = await aceitar(m, m.porto, id, vera.id); assert.equal(r.estado, 200);
  assert.deepEqual([r.json.dados.estado, r.json.dados.contacto, r.json.dados.atendimento.responsavel, r.json.dados.atendimento.consulta], ['aceite', { nome: 'ana', email: m.ana.email }, { id: vera.id, nome: 'vera' }, null]);
  const [a] = await respostas(m); assert.deepEqual([a.stand, a.concelho, a.fase, a.proposta], ['Auto porto', 'Porto', 'aceite', null]); assert.deepEqual(Object.keys(a).toSorted(), ['concelho', 'conversa', 'desde', 'fase', 'id', 'proposta', 'stand']);
  const [aviso] = await m.sino(m.ana, 'solicitacao-fase'); assert.deepEqual([aviso.loja, aviso.pessoa, aviso.dados.fase], ['Auto porto', null, 'aceite']); const [dela] = await m.sino(vera, 'pedido-atribuido'); assert.equal(dela.dados.solicitacao, id); assert.doesNotMatch(JSON.stringify(dela), /ana@/);
  const enviados = []; for (const n of m.porEmail.slice(antes)) enviados.push(await m.email(n)); assert.deepEqual(enviados.map(e => e.para).toSorted(), [m.ana.email, vera.email].toSorted());
  const paraVera = enviados.find(e => e.para === vera.email), paraAna = enviados.find(e => e.para === m.ana.email); assert.doesNotMatch(paraVera.texto + paraVera.html, /ana@/); assert.match(paraVera.texto, new RegExp(`/painel/quadro\\?pedido=${id}`)); assert.match(paraAna.texto, /Auto porto/); assert.doesNotMatch(paraAna.texto, /vera/);
});
test('de duas pessoas a aceitar ao mesmo tempo, só uma fica com o pedido', async () => {
  const { m, vera, gil, id } = await comPedido(), r = await Promise.all([aceitar(m, m.porto, id, vera.id), aceitar(m, gil, id, gil.id)]);
  assert.deepEqual(r.map(x => x.estado).toSorted(), [200, 409]); assert.deepEqual(await fases(m), ['aceite']); assert.equal((await m.pedir('PATCH', `/loja/solicitacoes/${id}`, { estado: 'ignorada' }, m.porto.cookie)).estado, 409);
});
test('só quem gere aceita e atribui, e só a alguém da loja com acesso', async () => {
  const { m, vera, id } = await comPedido();
  assert.equal((await aceitar(m, vera, id, vera.id)).estado, 403); assert.equal((await aceitar(m, m.ana, id, m.ana.id)).estado, 403); assert.equal((await aceitar(m, m.braga, id, m.braga.id)).estado, 404);
  for (const outro of [m.braga.id, m.ana.id]) assert.equal((await aceitar(m, m.porto, id, outro)).estado, 400); assert.equal((await atribuir(m, m.porto, id, vera.id)).estado, 404);
  await m.pedir('PUT', `/loja/colaboradores/${vera.id}/acesso`, { ativo: false }, m.porto.cookie); assert.equal((await aceitar(m, m.porto, id, vera.id)).estado, 400);
});
test('um vendedor só abre os pedidos que lhe derem', async () => {
  const { m, vera, id } = await comPedido(), rui = await m.vendedor('rui', m.porto), espera = async (q: Q) => (await m.pedir('GET', '/loja/solicitacoes/por-avaliar', undefined, q.cookie)).json.dados.map((p: any) => p.id);
  assert.equal((await pedido(m, vera, id)).estado, 404); await aceitar(m, m.porto, id, vera.id); assert.equal((await pedido(m, vera, id)).json.dados.contacto.email, m.ana.email);
  for (const q of [rui, m.braga]) { assert.equal((await pedido(m, q, id)).estado, 404); assert.equal((await desistir(m, q, id)).estado, 404); assert.equal((await avaliar(m, q, id)).estado, 404); } assert.deepEqual([await espera(vera), await espera(rui), await espera(m.porto), await espera(m.braga)], [[id], [], [id], []]);
  await atribuir(m, m.porto, id, rui.id); assert.deepEqual([(await pedido(m, vera, id)).estado, (await pedido(m, rui, id)).estado], [404, 200]); assert.deepEqual(await fases(m), ['aceite']);
});
test('o particular acompanha cada fase, sem ver o que se passa dentro da loja', async () => {
  const { m, vera, gil, id } = await comPedido(); await aceitar(m, m.porto, id, vera.id); const c = (await avaliar(m, vera, id)).json.dados.id as string;
  assert.equal((await pedido(m, vera, id)).json.dados.atendimento.consulta, c); assert.deepEqual(await fases(m), ['aceite', 'avaliar']);
  assert.equal((await agir(m, vera, c, { acao: 'pedir', versao: 0, mensagem: 'segredo da loja', contas: null, posicao: { de: null, ate: 6000 } })).estado, 200);
  assert.equal((await agir(m, gil, c, { acao: 'recusar', versao: 1, mensagem: 'nem pensar' })).estado, 200); assert.equal((await agir(m, vera, c, { acao: 'pedir', versao: 2, mensagem: null, contas: null, posicao: null })).estado, 200);
  assert.equal((await agir(m, gil, c, { acao: 'aprovar', versao: 3, mensagem: null, contas: null, valor: 6400, minimo: null })).estado, 200); assert.deepEqual(await fases(m), ['aceite', 'avaliar', 'preparar']);
  const antes = m.porEmail.length, r = await propor(m, vera, c); assert.equal(r.estado, 200, JSON.stringify(r.json)); assert.deepEqual(await fases(m), ['aceite', 'avaliar', 'preparar', 'proposta']); assert.equal(m.porEmail.length, antes + 1);
  const [a] = await respostas(m); assert.deepEqual([a.fase, a.proposta.preco, a.proposta.codigo], ['proposta', 6000, r.json.dados[0].codigo]);
  const tudo = JSON.stringify([(await m.pedir('GET', '/solicitacoes', undefined, m.ana.cookie)).json, (await m.pedir('GET', '/notificacoes', undefined, m.ana.cookie)).json]); assert.doesNotMatch(tudo, /segredo|nem pensar|6400|1234|vera|"gil"|recusad|aprovad/);
  const email = await m.email(m.porEmail.at(-1)!); assert.equal(email.para, m.ana.email); assert.match(email.texto, new RegExp(`/proposta/${a.proposta.codigo}`)); assert.doesNotMatch(email.texto, /6[. ]?000/);
  await propor(m, vera, c, { email: m.ana.email.toUpperCase(), preco: 6100 }); assert.equal(m.porEmail.length, antes + 1, 'já segue a proposta em PDF'); assert.equal((await respostas(m))[0].proposta.preco, 6100);
});
test('mover para a coluna da proposta não diz ao particular que há uma proposta', async () => {
  const { m, vera, gil, id } = await comPedido(); await aceitar(m, m.porto, id, gil.id); const c = (await avaliar(m, gil, id)).json.dados.id; await agir(m, gil, c, { acao: 'propor', versao: 0 });
  assert.deepEqual(await fases(m), ['aceite', 'avaliar', 'preparar']); assert.equal((await respostas(m))[0].proposta, null); assert.equal((await avaliar(m, vera, id)).estado, 404);
});
test('num pedido sem modelo, o stand avalia o modelo que escolher, mas só da mesma marca', async () => {
  const m = await montar(), id = (await m.enviar(await m.consultar({ modelo: null }))).json.dados.id as string; await aceitar(m, m.porto, id, m.porto.id);
  assert.equal((await avaliar(m, m.porto, id, { marca: 'BMW', modelo: 'x1' })).estado, 400); const r = await avaliar(m, m.porto, id, { modelo: 'one' }); assert.equal(r.estado, 200, JSON.stringify(r.json));
  assert.equal((await propor(m, m.porto, r.json.dados.id)).estado, 200); assert.deepEqual(await fases(m), ['aceite', 'avaliar', 'proposta']);
});
test('a consulta tem de ser do mesmo carro e do outro lado do negócio, e não se junta a outra', async () => {
  const { m, id } = await comPedido(); await aceitar(m, m.porto, id, m.porto.id); const solta = (await simular(m, m.porto, null)).json.dados.id;
  assert.equal((await avaliar(m, m.porto, id, { modelo: 'one' })).estado, 400); assert.equal((await m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada, contas: null, solicitacao: id }, m.porto.cookie)).estado, 400); assert.equal((await pedido(m, m.porto, id)).json.dados.atendimento.consulta, null);
  await propor(m, m.porto, solta, { cliente: 'outro cliente' }); const c = (await avaliar(m, m.porto, id)).json.dados.id; assert.notEqual(c, solta); assert.equal((await avaliar(m, m.porto, id)).json.dados.id, c); assert.equal((await respostas(m))[0].proposta, null);
  const cartoes = (await m.pedir('GET', '/processos?coluna=consultas', undefined, m.porto.cookie)).json.dados.map((x: any) => [x.consulta.id, x.pedido]); assert.ok(cartoes.some(([i, p]: any) => i === c && p === id), JSON.stringify(cartoes));
  assert.equal((await m.pedir('DELETE', `/conta/consultas/${c}`, undefined, m.porto.cookie)).estado, 409);
});
test('deixar de tratar esconde o contacto, avisa a pessoa e não tem volta', async () => {
  const { m, vera, id } = await comPedido(); await aceitar(m, m.porto, id, vera.id); const c = (await avaliar(m, vera, id)).json.dados.id; assert.equal((await agir(m, vera, c, { acao: 'perder', versao: 0, motivo: 'preco', mensagem: null })).estado, 200);
  assert.deepEqual(await fases(m), ['aceite', 'avaliar', 'desistiu']); assert.equal((await respostas(m))[0].fase, 'desistiu'); assert.equal((await pedido(m, m.porto, id)).estado, 404); assert.equal((await aceitar(m, m.porto, id, vera.id)).estado, 404); assert.equal((await desistir(m, vera, id)).estado, 404);
  assert.equal((await m.pedir('DELETE', `/conta/consultas/${c}`, undefined, vera.cookie)).estado, 200);
});
test('em pausa, quem já aceitou continua. Encerrada, deixa de ter o contacto e é avisado', async () => {
  const { m, vera, id } = await comPedido(); await aceitar(m, m.porto, id, vera.id); await m.mudar(id, 'pausada'); assert.equal((await pedido(m, vera, id)).estado, 200);
  assert.equal((await m.pedir('GET', '/loja/solicitacoes?estado=tratar', undefined, m.porto.cookie)).json.meta.total, 1); await m.mudar(id, 'encerrada'); assert.equal((await pedido(m, vera, id)).estado, 404); assert.equal((await m.sino(vera, 'pedido-encerrado')).length, 1); assert.equal((await m.sino(m.porto, 'pedido-encerrado')).length, 0);
});
test('com a partilha desligada neste servidor, ninguém aceita', async () => {
  const m = await montar(), id = (await m.enviar(await m.consultar())).json.dados.id; const n = await montar({ partilhaStands: false }); assert.equal((await aceitar(n, n.porto, id, n.porto.id)).estado, 403);
});
test('apagar a conta tira o nome e o email das propostas', async () => {
  const { m, id } = await comPedido(); await aceitar(m, m.porto, id, m.porto.id); const c = (await avaliar(m, m.porto, id)).json.dados.id; await propor(m, m.porto, c, { email: m.ana.email }); assert.equal((await m.pedir('DELETE', '/conta', { fecharLoja: false }, m.ana.cookie)).estado, 200);
  const { rows } = await m.db.query('select cliente, cliente_email, desativada_em is not null fora from proposta'); assert.deepEqual(rows, [{ cliente: 'Cliente', cliente_email: null, fora: true }]); assert.deepEqual((await m.pedir('GET', '/notificacoes', undefined, m.porto.cookie)).json.dados.filter((x: any) => x.dados.solicitacao), []);
});
test('a simulação é privada: o cliente não sabe, a fase não muda e não entra no quadro', async () => {
  const { m, vera, gil, id } = await comPedido(), quadro = async (q: Q) => (await m.pedir('GET', '/processos?coluna=consultas', undefined, q.cookie)).json.dados.map((x: any) => x.consulta.id);
  assert.equal((await simular(m, vera, id)).estado, 404, 'um vendedor só simula o que lhe derem'); assert.equal((await simular(m, m.braga, id)).estado, 404);
  const a = (await simular(m, m.porto, id)).json.dados.id, b = (await simular(m, m.porto, id, { preco: 5000 })).json.dados.id, dele = (await simular(m, gil, id)).json.dados.id;
  const p = (await pedido(m, m.porto, id)).json.dados; assert.deepEqual([p.estado, p.contacto, p.atendimento, p.simulacoes.map((x: any) => x.id)], ['enviada', null, undefined, [b, a]]); assert.deepEqual((await pedido(m, gil, id)).json.dados.simulacoes.map((x: any) => x.id), [dele]);
  assert.deepEqual([await fases(m), await quadro(m.porto), await quadro(gil)], [[], [], []]); assert.equal((await propor(m, m.porto, a)).estado, 404);
  assert.equal((await m.pedir('GET', '/conta/consultas', undefined, m.porto.cookie)).json.dados.find((x: any) => x.id === a).simula, id);
  assert.equal((await m.pedir('DELETE', `/conta/consultas/${b}`, undefined, m.porto.cookie)).estado, 200); assert.equal((await usar(m, m.porto, id, b)).estado, 404); assert.equal((await usar(m, m.porto, id, dele)).estado, 404);
});
test('usar uma simulação aceita o pedido uma só vez e começa as tratativas', async () => {
  const { m, gil, id } = await comPedido(), a = (await simular(m, m.porto, id)).json.dados.id, b = (await simular(m, gil, id)).json.dados.id, r = await Promise.all([usar(m, m.porto, id, a), usar(m, gil, id, b)]);
  assert.deepEqual(r.map(x => x.estado).toSorted(), [200, 409]); assert.deepEqual(await fases(m), ['aceite', 'avaliar']);
  const [quem, minha] = r[0].estado === 200 ? [m.porto, a] : [gil, b], p = (await pedido(m, quem, id)).json.dados; assert.deepEqual([p.estado, p.atendimento.consulta, p.contacto.email, p.simulacoes], ['avaliar', minha, m.ana.email, []]);
  assert.equal((await usar(m, quem, id, minha)).estado, 200); assert.deepEqual(await fases(m), ['aceite', 'avaliar']); assert.ok((await m.pedir('GET', '/processos?coluna=consultas', undefined, quem.cookie)).json.dados.some((x: any) => x.consulta.id === minha));
});
test('aceitar sem simular deixa o pedido à espera, e com a partilha desligada não se responde', async () => {
  const { m, id } = await comPedido(); await aceitar(m, m.porto, id, m.porto.id); assert.deepEqual((await m.pedir('GET', '/loja/solicitacoes/por-avaliar', undefined, m.porto.cookie)).json.dados.map((x: any) => x.id), [id]); await simular(m, m.porto, id); assert.equal((await pedido(m, m.porto, id)).json.dados.estado, 'aceite');
  const n = await montar({ partilhaStands: false }); assert.equal((await usar(n, n.porto, id, id)).estado, 403);
});
