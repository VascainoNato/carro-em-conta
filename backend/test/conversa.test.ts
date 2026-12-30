import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cartoesDe } from '../src/services/resposta.service.ts';
import type { Solicitacao } from '../src/types/solicitacao.types.ts';
import { entrada, montar } from './apoio/solicitacoes.ts';

type M = Awaited<ReturnType<typeof montar>>;
type Q = { cookie: string };
const PDF = Buffer.from('%PDF-1.4\nteste\n%%EOF');
const criado: { comContas: boolean }[] = [];
const agir = (m: M, quem: Q, id: string, corpo: object) => m.pedir('POST', `/processos/${id}/acoes`, corpo, quem.cookie);
const propor = (m: M, quem: Q, id: string, preco = 6000) => m.pedir('POST', `/processos/${id}/propostas`, { cliente: 'ana', email: null, preco, dias: 10, mensagem: null }, quem.cookie);
const conversas = async (m: M, quem: Q) => (await m.pedir('GET', '/chat/conversas', undefined, quem.cookie)).json.dados as any[];
const doCliente = async (m: M, quem: Q) => (await conversas(m, quem)).filter(c => c.tipo === 'cliente');
const mensagens = (m: M, quem: Q, id: string) => m.pedir('GET', `/chat/conversas/${id}/mensagens`, undefined, quem.cookie);
const escrever = (m: M, quem: Q, id: string, texto: string, mais = {}) => m.pedir('POST', `/chat/conversas/${id}/mensagens`, { chave: randomUUID(), texto, ...mais }, quem.cookie);
const quadro = async (m: M) => Object.fromEntries((await m.pedir('GET', '/solicitacoes/quadro', undefined, m.ana.cookie)).json.dados.colunas.filter((c: any) => c.cartoes.length).map((c: any) => [c.id, c.cartoes.map((x: any) => x.resposta?.fase ?? 'pedido')]));
const minha = async (m: M) => (await m.pedir('GET', '/solicitacoes', undefined, m.ana.cookie)).json.dados[0] as any;
/** O gerente Gil responde ao pedido da Ana: assim não precisa de aprovação. */
async function comProposta() {
  const m = await montar({ relatorios: { proposta: async () => null, criar: async (_id: string, _q: unknown, comContas: boolean) => { criado.push({ comContas }); return { nome: 'consulta.pdf', dados: PDF }; } } as never }), gil = await m.gerente('gil', m.porto), rui = await m.vendedor('rui', m.porto);
  const id = (await m.enviar(await m.consultar())).json.dados.id as string; await m.pedir('POST', `/loja/solicitacoes/${id}/aceitar`, { responsavel: gil.id }, m.porto.cookie);
  const c = (await m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada: { ...entrada, operacao: 'comprar', preco: 6500 }, contas: { operacao: 'comprar', objetivo: 1234, reparacao: 0, preco: 6500, iva: false }, solicitacao: id }, gil.cookie)).json.dados.id as string;
  assert.equal((await m.pedir('POST', `/loja/solicitacoes/${id}/consulta`, { consulta: c }, gil.cookie)).estado, 200);
  assert.equal((await propor(m, gil, c)).estado, 200); const atendimento = (await minha(m)).respostas[0].id as string;
  const responder = (resposta: string, quem: Q = m.ana, a = atendimento) => m.pedir('POST', `/solicitacoes/${id}/respostas`, { atendimento: a, resposta }, quem.cookie);
  return { m, gil, rui, id, c, atendimento, responder };
}
async function aFalar() { const x = await comProposta(), r = await x.responder('falar'); assert.equal(r.estado, 200, JSON.stringify(r.json)); return { ...x, conversa: r.json.dados.respostas[0].conversa as string }; }

test('"Falar com o stand" abre uma conversa com quem atende e o responsável da loja, e a proposta à cabeça', async () => {
  const { m, gil, rui, id, responder } = await comProposta(); assert.deepEqual(await quadro(m), { proposta: ['proposta'] }); assert.deepEqual(await conversas(m, m.ana), []);
  const antes = m.porEmail.length, r = await responder('falar'), [a] = r.json.dados.respostas; assert.equal(a.fase, 'conversa');
  for (const q of [m.ana, gil, m.porto]) { const [c] = await doCliente(m, q); assert.equal(c.id, a.conversa); assert.deepEqual([c.cliente.stand, c.cliente.cliente, c.cliente.aberta, c.cliente.pessoas.map((p: any) => p.nome).toSorted()], ['Auto porto', 'ana', true, ['ana', 'gil', 'porto']]); }
  for (const q of [rui, m.braga]) assert.deepEqual(await doCliente(m, q), []);
  const [p] = (await mensagens(m, m.ana, a.conversa)).json.dados; assert.deepEqual([p.proposta.preco, p.proposta.codigo, p.autor], [6000, a.proposta.codigo, gil.id]);
  const [aviso] = await m.sino(gil, 'pedido-resposta'); assert.deepEqual([aviso.dados.resposta, aviso.dados.conversa, aviso.dados.solicitacao], ['falar', a.conversa, id]); assert.equal(m.porEmail.length, antes + 1);
  const email = await m.email(m.porEmail.at(-1)!); assert.equal(email.para, gil.email); assert.match(email.texto, new RegExp(`conversa=${a.conversa}`)); assert.doesNotMatch(email.texto + email.html, /ana@/);
  // Dois cliques: a mesma conversa, sem outra proposta nem outro aviso.
  assert.equal((await responder('falar')).json.dados.respostas[0].conversa, a.conversa); assert.equal((await mensagens(m, m.ana, a.conversa)).json.dados.length, 1); assert.equal((await m.sino(gil, 'pedido-resposta')).length, 1); assert.deepEqual(await quadro(m), { conversa: ['conversa'] });
});
test('a conversa abre com a mensagem que a loja juntou à proposta e, a seguir, com a do cliente', async () => {
  const { m, gil, id, c, atendimento } = await comProposta(); assert.equal((await m.pedir('POST', `/processos/${c}/propostas`, { cliente: 'ana', email: null, precoDe: 5800, preco: 6100, dias: 10, mensagem: 'Olá, Ana! Esta é a nossa proposta.' }, gil.cookie)).estado, 200);
  const falar = (mensagem: string) => m.pedir('POST', `/solicitacoes/${id}/respostas`, { atendimento, resposta: 'falar', mensagem }, m.ana.cookie); assert.equal((await falar('x'.repeat(1001))).estado, 400);
  const [a] = (await falar(' Recebi a vossa proposta. ')).json.dados.respostas; await falar('outra vez'); assert.deepEqual([a.proposta.precoDe, a.proposta.preco], [5800, 6100]);
  const l = (await mensagens(m, gil, a.conversa)).json.dados.toSorted((x: any, y: any) => x.id - y.id); assert.deepEqual(l.map((x: any) => [x.autor, x.texto, x.proposta?.precoDe ?? null]), [[gil.id, 'Olá, Ana! Esta é a nossa proposta.', 5800], [m.ana.id, 'Recebi a vossa proposta.', null]]);
});
test('a quem quer comprar, a loja vende, mesmo com as contas de quem ainda vai comprar o veículo', async () => {
  const m = await montar(), gil = await m.gerente('gil', m.porto), id = (await m.enviar(await m.consultar({ operacao: 'comprar' }))).json.dados.id as string; await m.pedir('POST', `/loja/solicitacoes/${id}/aceitar`, { responsavel: gil.id }, m.porto.cookie);
  const c = (await m.pedir('POST', '/conta/consultas', { tipo: 'avaliacao', entrada: { ...entrada, operacao: 'vender' }, contas: { operacao: 'comprar', objetivo: 1234, reparacao: 0, preco: null, iva: false }, solicitacao: id }, gil.cookie)).json.dados.id as string;
  assert.equal((await m.pedir('POST', `/loja/solicitacoes/${id}/consulta`, { consulta: c }, gil.cookie)).estado, 200); await m.db.query("update consulta set resultado = $2::jsonb where id = $1", [c, JSON.stringify({ mercado: 7000, valor: 5000, veredicto: null })]);
  const d = (await m.pedir('GET', `/processos/${c}`, undefined, gil.cookie)).json.dados.proposta; assert.deepEqual([d.operacao, d.outrasContas, d.maximo, d.minimo, d.aprovado], ['vender', true, null, null, null]);
  const visto = (await m.pedir('POST', `/processos/${c}/preco`, { preco: { de: 6000, ate: 6500 }, proposta: true }, gil.cookie)).json.dados; assert.deepEqual([visto.de.lucro, visto.ate.lucro, visto.de.margem], [1000, 1500, 16.7]);
  const [p] = (await propor(m, gil, c, 6500)).json.dados; assert.equal((await m.pedir('POST', '/propostas/ler', { codigo: p.codigo })).json.dados.operacao, 'vender'); assert.equal((await m.pedir('POST', '/propostas/ler', { codigo: p.codigo })).json.dados.pedido, true);
});
test('só responde a um stand quem fez o pedido', async () => {
  const { m, gil, responder } = await comProposta(), bia = await m.conta('bia');
  assert.equal((await responder('falar', bia)).estado, 404); assert.equal((await responder('falar', gil)).estado, 403); assert.equal((await responder('falar', m.ana, randomUUID())).estado, 404); assert.equal((await responder('confirmar')).estado, 409); assert.equal((await responder('aceitar')).estado, 400);
});
test('o particular só chega às próprias conversas, e nunca ao que é da equipa', async () => {
  const { m, gil, rui, conversa } = await aFalar(), bia = await m.conta('bia'), geral = (await conversas(m, gil)).find(c => c.tipo === 'geral').id as string; await escrever(m, gil, geral, 'segredo da equipa');
  for (const [metodo, caminho, corpo] of [['GET', '/chat/pessoas'], ['POST', '/chat/conversas/direta', { pessoa: gil.id }], ['POST', '/chat/conversas/grupo', { nome: 'Grupo', pessoas: [gil.id] }], ['PUT', `/chat/conversas/${conversa}/grupo`, { nome: 'Grupo', pessoas: [gil.id] }]] as const) assert.equal((await m.pedir(metodo, caminho, corpo, m.ana.cookie)).estado, 403, caminho);
  assert.equal((await mensagens(m, m.ana, geral)).estado, 404); assert.equal((await escrever(m, m.ana, geral, 'olá')).estado, 404);
  for (const q of [bia, rui, m.braga]) { assert.equal((await mensagens(m, q, conversa)).estado, 404); assert.equal((await escrever(m, q, conversa, 'olá')).estado, 404); }
  // Nem quem gere a loja muda quem está na conversa com o cliente.
  assert.equal((await m.pedir('PUT', `/chat/conversas/${conversa}/grupo`, { nome: 'Outro', pessoas: [rui.id] }, m.porto.cookie)).estado, 404);
  assert.doesNotMatch(JSON.stringify([await conversas(m, m.ana), (await mensagens(m, m.ana, conversa)).json]), /segredo|@exemplo|rui|1234/);
});
test('os dois escrevem e cada um é avisado com o nome do outro lado', async () => {
  const { m, gil, conversa } = await aFalar(); assert.equal((await escrever(m, m.ana, conversa, 'Podemos ver amanhã?')).estado, 200); assert.equal((await escrever(m, gil, conversa, 'Sim.')).estado, 200);
  const [daAna] = await m.sino(m.ana, 'mensagem'), [doGil] = await m.sino(gil, 'mensagem'); assert.deepEqual([daAna.dados.onde, daAna.dados.nome, doGil.dados.nome], ['cliente', 'Auto porto', 'ana']);
  const [ultima] = (await mensagens(m, m.ana, conversa)).json.dados; await m.pedir('PUT', `/chat/conversas/${conversa}/lida`, { ate: ultima.id }, m.ana.cookie); assert.deepEqual(await m.sino(m.ana, 'mensagem'), []);
});
test('a um cliente, a loja nunca mostra as contas nem o nome que deu à consulta', async () => {
  const { m, gil, c, conversa } = await aFalar(); await m.pedir('PATCH', `/conta/consultas/${c}`, { nome: 'cliente apressado' }, gil.cookie);
  const r = await m.pedir('POST', `/chat/conversas/${conversa}/consultas`, { chave: randomUUID(), consulta: c, texto: '', comContas: true }, gil.cookie); assert.equal(r.estado, 200, JSON.stringify(r.json)); assert.equal(criado.at(-1)!.comContas, false);
  const visto = (await mensagens(m, m.ana, conversa)).json; assert.equal(visto.dados[0].consulta.resumo.contas, null); assert.equal(visto.dados[0].consulta.resumo.valor, null); assert.doesNotMatch(JSON.stringify([visto, await conversas(m, m.ana)]), /apressado|1234|6500/);
  assert.equal((await m.pedir('GET', `/conta/consultas/${c}`, undefined, m.ana.cookie)).estado, 404, 'só recebe o resumo e o PDF');
});
test('os ficheiros do particular ficam na loja da conversa, e só quem lá está os abre', async () => {
  const { m, gil, rui, conversa } = await aFalar(), base = `/chat/anexos?tipo=documento&nome=livrete.pdf`;
  const enviar = (caminho: string, quem: Q) => fetch(`${m.base}${caminho}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', cookie: quem.cookie }, body: PDF }), abrir = async (quem: Q, a: string) => (await fetch(`${m.base}/chat/anexos/${a}`, { headers: { cookie: quem.cookie } })).status;
  assert.equal((await enviar(base, m.ana)).status, 404, 'sem dizer a conversa'); const bia = await m.conta('bia'); assert.equal((await enviar(`${base}&conversa=${conversa}`, bia)).status, 404);
  const a = (await (await enviar(`${base}&conversa=${conversa}`, m.ana)).json() as any).dados.id as string; assert.equal(await abrir(gil, a), 404, 'ainda não seguiu'); assert.equal((await escrever(m, m.ana, conversa, '', { anexo: a })).estado, 200);
  assert.deepEqual([await abrir(m.ana, a), await abrir(gil, a), await abrir(rui, a), await abrir(m.braga, a), await abrir(bia, a)], [200, 200, 404, 404, 404]);
  await m.pedir('DELETE', '/conta', { confirmo: true }, m.ana.cookie); assert.equal((await m.db.query('select 1 from anexo where id = $1', [a])).rows.length, 0); assert.equal((await m.db.query("select 1 from conversa where tipo = 'cliente'")).rows.length, 0); assert.doesNotMatch(JSON.stringify((await m.pedir('GET', '/notificacoes', undefined, gil.cookie)).json), /"ana"/);
});
test('"Não tenho interesse" tira o contacto à loja e fecha a porta a mais propostas', async () => {
  const { m, gil, id, c, responder } = await comProposta(); assert.equal((await responder('recusar')).json.dados.respostas[0].fase, 'recusada'); assert.deepEqual(await quadro(m), { espera: ['pedido'], terminados: ['recusada'] });
  assert.equal((await m.pedir('GET', `/loja/solicitacoes/${id}`, undefined, gil.cookie)).estado, 404); assert.equal((await m.sino(gil, 'pedido-resposta'))[0].dados.resposta, 'recusar'); assert.equal((await propor(m, gil, c, 6200)).estado, 409); assert.equal((await responder('falar')).estado, 409);
});
test('uma proposta nova entra na conversa, e a fase não anda para trás', async () => {
  const { m, gil, c, conversa } = await aFalar(); assert.equal((await propor(m, gil, c, 6200)).estado, 200);
  const l = (await mensagens(m, m.ana, conversa)).json.dados; assert.deepEqual(l.map((x: any) => x.proposta.preco), [6200, 6000]); assert.equal((await minha(m)).respostas[0].fase, 'conversa'); assert.equal((await m.sino(m.ana, 'solicitacao-fase'))[0].dados.fase, 'proposta');
  await m.db.query('update proposta set desativada_em = now() where preco = 6000'); assert.deepEqual((await mensagens(m, m.ana, conversa)).json.dados.map((x: any) => x.proposta.codigo === null), [false, true]);
});
test('o stand dá o negócio como feito e só o particular o confirma', async () => {
  const { m, gil, id, c, conversa, responder } = await aFalar(), versao = async () => (await m.pedir('GET', `/processos/${c}`, undefined, gil.cookie)).json.dados.processo.versao, fase = async () => (await minha(m)).respostas[0].fase;
  await agir(m, gil, c, { acao: 'fechar', versao: await versao(), precoFinal: 6000 }); assert.equal(await fase(), 'confirmar'); assert.deepEqual(await quadro(m), { conversa: ['confirmar'] });
  await agir(m, gil, c, { acao: 'propor', versao: await versao() }); assert.equal(await fase(), 'conversa', 'a loja voltou atrás');
  await agir(m, gil, c, { acao: 'fechar', versao: await versao(), precoFinal: 6000 }); assert.equal((await responder('ainda-nao')).json.dados.respostas[0].fase, 'conversa'); assert.equal((await m.sino(gil, 'pedido-resposta'))[0].dados.resposta, 'ainda-nao');
  await agir(m, gil, c, { acao: 'propor', versao: await versao() }); await agir(m, gil, c, { acao: 'fechar', versao: await versao(), precoFinal: 6000 }); assert.equal((await responder('confirmar')).json.dados.respostas[0].fase, 'feito'); assert.deepEqual(await quadro(m), { terminados: ['feito'] });
  // Encerrar aos outros não acaba com a conversa de quem fez negócio.
  assert.equal((await m.mudar(id, 'encerrada')).estado, 200); assert.equal((await escrever(m, m.ana, conversa, 'Até amanhã.')).estado, 200); assert.equal((await m.pedir('GET', `/loja/solicitacoes/${id}`, undefined, gil.cookie)).json.dados.contacto.email, m.ana.email); assert.deepEqual(await m.sino(gil, 'pedido-encerrado'), []);
});
test('encerrar ou desistir deixa a conversa só para ler', async () => {
  const um = await aFalar(); await um.m.mudar(um.id, 'encerrada'); assert.equal((await mensagens(um.m, um.m.ana, um.conversa)).estado, 200); for (const q of [um.m.ana, um.gil]) assert.equal((await escrever(um.m, q, um.conversa, 'olá')).estado, 400); assert.equal((await doCliente(um.m, um.gil))[0].cliente.aberta, false);
  const dois = await aFalar(); assert.equal((await dois.m.pedir('POST', `/loja/solicitacoes/${dois.id}/desistir`, {}, dois.gil.cookie)).estado, 200); assert.equal((await escrever(dois.m, dois.m.ana, dois.conversa, 'olá')).estado, 400); assert.deepEqual(await quadro(dois.m), { espera: ['pedido'], terminados: ['desistiu'] });
});
test('quem passa a tratar do pedido entra na conversa, e quem deixou de tratar sai', async () => {
  const { m, gil, rui, id, conversa } = await aFalar(); await escrever(m, m.ana, conversa, 'Olá'); assert.equal((await m.pedir('PUT', `/loja/solicitacoes/${id}/responsavel`, { responsavel: rui.id }, m.porto.cookie)).estado, 200);
  assert.equal((await mensagens(m, rui, conversa)).json.dados.length, 2); assert.equal((await mensagens(m, gil, conversa)).estado, 404); assert.equal((await minha(m)).respostas[0].proposta.preco, 6000, 'a proposta continua à vista');
});
test('um antigo vendedor que passou a particular não vê as conversas dos clientes', async () => {
  const { m, gil, conversa } = await aFalar(); await m.db.query("update conta set tipo = 'particular', loja_id = null where id = $1", [gil.id]); assert.deepEqual(await conversas(m, gil), []); assert.equal((await mensagens(m, gil, conversa)).estado, 404);
});
test('o quadro do particular: cada stand no seu sítio, e o pedido só enquanto ninguém o trata', () => {
  const s = (estado: string, ...fases: string[]) => cartoesDe({ id: 's', estado, mudouEm: '2026-12-02', respostas: fases.map((fase, i) => ({ id: String(i), fase, desde: '2026-12-01' })) } as unknown as Solicitacao).map(c => c.coluna);
  assert.deepEqual([s('aberta'), s('pausada'), s('encerrada'), s('aberta', 'desistiu'), s('aberta', 'aceite', 'proposta', 'recusada'), s('encerrada', 'conversa', 'feito'), s('aberta', 'feito')], [['espera'], ['espera'], ['terminados'], ['terminados', 'espera'], ['avaliacao', 'proposta', 'terminados'], ['terminados', 'terminados'], ['terminados']]);
});
test('o quadro do particular filtra pela operação e pelo período do pedido', async () => {
  const m = await montar(); await m.enviar(await m.consultar()); const ver = async (q: string) => (await m.pedir('GET', `/solicitacoes/quadro${q}`, undefined, m.ana.cookie)), quantos = async (q: string) => (await ver(q)).json.dados.colunas.reduce((n: number, c: any) => n + c.cartoes.length, 0);
  assert.deepEqual([await quantos(''), await quantos('?operacao=vender'), await quantos('?operacao=comprar'), await quantos('?dias=7')], [1, 1, 0, 1]);
  await m.db.query("update solicitacao set criada_em = now() - interval '40 days'"); assert.deepEqual([await quantos('?dias=30'), await quantos('?dias=90&operacao=vender'), await quantos('')], [0, 1, 1]);
  assert.deepEqual([(await ver('?operacao=trocar')).estado, (await ver('?dias=0')).estado], [400, 400]);
});
