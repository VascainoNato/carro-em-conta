import test from 'node:test';
import assert from 'node:assert/strict';
import { PROPOSTA_DIAS } from '../src/config/propostas.ts';
import { apagarEmailsDeClientes, listarPropostas } from '../src/models/proposta.model.ts';
import { criarEnvioProposta } from '../src/services/proposta.service.ts';
import type { PedidoEmail } from '../src/types/fila.types.ts';
import { comContas } from './apoio/contas.ts';

type P = { id: string; cookie: string };
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 }, contas = { operacao: 'comprar', objetivo: 1500, reparacao: 777, preco: 9000, iva: true };
const PEDIDO = { cliente: 'Sr. Alves', email: null, preco: 8000, dias: 7, mensagem: 'Pagamos no próprio dia.' };
async function loja() {
  const emails: PedidoEmail[] = [], m = await comContas({ fila: { abrir: async () => async () => {}, abrirAvisos: async () => async () => {}, abrirEmails: async () => async (_t, p) => { emails.push(p); } } });
  const dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), rita = await m.vendedor('rita', dono), ze = await m.vendedor('ze', dono);
  const consulta = async (p: P) => { const { id } = (await m.pedir('POST', '/conta/consultas', { entrada, contas }, p.cookie)).json.dados; await m.db.query('update consulta set resultado = $2::jsonb where id = $1', [id, JSON.stringify({ mercado: 12000, valor: 8940, veredicto: null })]); return id as string; };
  const agir = async (p: P, id: string, corpo: object) => { const { versao } = (await m.pedir('GET', `/processos/${id}`, undefined, p.cookie)).json.dados.processo; return m.pedir('POST', `/processos/${id}/acoes`, { versao, ...corpo }, p.cookie); };
  const aprovada = async () => { const id = await consulta(rita); await agir(rita, id, { acao: 'pedir' }); assert.equal((await agir(gil, id, { acao: 'aprovar', valor: 8500 })).estado, 200); return id; };
  const propor = (p: P, id: string, mais: object = {}) => m.pedir('POST', `/processos/${id}/propostas`, { ...PEDIDO, ...mais }, p.cookie), abrir = (codigo: string) => m.pedir('POST', '/propostas/ler', { codigo });
  return { m, dono, gil, rita, ze, consulta, agir, aprovada, propor, abrir, emails };
}

test('só de uma consulta aprovada, e nunca acima do máximo aprovado', async () => {
  const { m, dono, gil, rita, ze, consulta, aprovada, propor, agir } = await loja(), outro = await m.lojista('outro'), por = await consulta(rita);
  const pode = async (p: P, id: string) => (await m.pedir('GET', `/processos/${id}`, undefined, p.cookie)).json.dados.proposta;
  assert.deepEqual(await pode(rita, por), { operacao: 'comprar', outrasContas: false, pode: 'por-aprovar', maximo: null, minimo: null, aprovado: null }); assert.equal((await propor(rita, por)).estado, 403);
  const id = await aprovada();
  assert.deepEqual([await pode(rita, id), await pode(gil, id)], [{ operacao: 'comprar', outrasContas: false, pode: 'sim', maximo: 8500, minimo: null, aprovado: { de: null, ate: 8500 } }, { operacao: 'comprar', outrasContas: false, pode: 'nao', maximo: 8500, minimo: null, aprovado: { de: null, ate: 8500 } }]);
  const alta = await propor(rita, id, { preco: 8500.01 });
  assert.deepEqual([alta.estado, alta.json.erro.campos[0].campo], [400, 'preco']);
  for (const p of [ze, outro]) { assert.equal((await propor(p, id)).estado, 404); assert.equal((await m.pedir('GET', `/processos/${id}/propostas`, undefined, p.cookie)).estado, 404); }
  assert.equal((await m.pedir('POST', `/processos/${id}/propostas`, PEDIDO)).estado, 401); assert.equal((await propor(gil, id)).estado, 403);
  for (const mau of [{ cliente: ' ' }, { dias: 0 }, { dias: 91 }, { preco: 0 }, { email: 'x' }]) assert.equal((await propor(rita, id, mau)).estado, 400, JSON.stringify(mau));
  assert.equal((await propor(rita, id, { preco: 8500 })).estado, 200);
  assert.equal((await m.pedir('GET', `/processos/${id}`, undefined, rita.cookie)).json.dados.processo.estado, 'proposta');
  // Quem decide na loja não precisa de aprovação. Uma consulta terminada já não dá propostas.
  assert.equal((await propor(dono, await consulta(dono))).estado, 200);
  await agir(rita, id, { acao: 'perder', motivo: 'preco' }); assert.equal((await propor(rita, id)).estado, 403);
});
test('ao vender, não desce do mínimo aprovado; acima do anunciado segue, e o cliente não vê o intervalo', async () => {
  const { m, gil, rita, agir, propor, abrir } = await loja(), { id } = (await m.pedir('POST', '/conta/consultas', { entrada: { ...entrada, operacao: 'vender' }, contas: { ...contas, operacao: 'vender' } }, rita.cookie)).json.dados;
  await m.db.query('update consulta set resultado = $2::jsonb where id = $1', [id, JSON.stringify({ mercado: 12000, valor: 12420, veredicto: null })]);
  await agir(rita, id, { acao: 'pedir' }); assert.equal((await agir(gil, id, { acao: 'aprovar', valor: 12345, minimo: 11222 })).estado, 200);
  const baixa = await propor(rita, id, { preco: 11221 }); assert.deepEqual([baixa.estado, baixa.json.erro.campos[0].campo], [400, 'preco']);
  assert.equal((await propor(rita, id, { preco: 13000 })).estado, 200);
  const texto = JSON.stringify((await abrir((await propor(rita, id, { preco: 11500 })).json.dados[0].codigo)).json); for (const segredo of ['11222', '12345', '12420']) assert.ok(!texto.includes(segredo), segredo);
});
test('em intervalo, os dois valores ficam por ordem e dentro do que foi aprovado', async () => {
  const { m, rita, aprovada, propor, abrir } = await loja(), id = await aprovada(), campo = async (mais: object) => { const r = await propor(rita, id, mais); return [r.estado, r.json.erro?.campos[0].campo]; };
  assert.deepEqual([await campo({ precoDe: 8000, preco: 8000 }), await campo({ precoDe: 0 }), await campo({ precoDe: 8000, preco: 8600 })], [[400, 'preco'], [400, 'precoDe'], [400, 'preco']]);
  const [p] = (await propor(rita, id, { precoDe: 7500, preco: 8500 })).json.dados; assert.deepEqual([p.precoDe, p.preco], [7500, 8500]); const v = (await abrir(p.codigo)).json.dados; assert.deepEqual([v.precoDe, v.preco, v.pedido], [7500, 8500, false]);
  const visto = (await m.pedir('POST', `/processos/${id}/preco`, { preco: { de: 7500, ate: 8500 }, proposta: true }, rita.cookie)).json.dados; assert.ok(visto.de.lucro > visto.ate.lucro); assert.deepEqual([visto.de.margem, visto.ate.margem], [7500, 8500].map((x, i) => Math.round([visto.de, visto.ate][i].lucro / x * 1000) / 10));
});
test('uma loja sem a coluna da avaliação propõe sem aprovação', async () => {
  const { m, dono, rita, consulta, propor } = await loja(), id = await consulta(rita);
  assert.equal((await m.pedir('PUT', '/loja/quadro', { versao: 0, colunas: [{ id: 'consultas', nome: 'Consultas' }, { id: 'concluidas', nome: 'Concluídas' }], destinos: {} }, dono.cookie)).estado, 200);
  assert.equal((await propor(rita, id)).estado, 200);
  // Sem a coluna das propostas, a consulta fica onde estava.
  assert.equal((await m.pedir('GET', `/processos/${id}`, undefined, rita.cookie)).json.dados.processo.estado, 'consulta');
});
test('o cliente só recebe o que é dele, e o link para quando deve', async () => {
  const { m, gil, rita, aprovada, propor, abrir } = await loja(), id = await aprovada(), [p] = (await propor(rita, id)).json.dados, r = await abrir(p.codigo);
  assert.deepEqual(Object.keys(r.json.dados).sort(), ['cliente', 'carro', 'contacto', 'criadaEm', 'expirada', 'loja', 'mensagem', 'operacao', 'pedido', 'precoDe', 'preco', 'validaAte', 'vendedor'].sort());
  assert.deepEqual([r.json.dados.preco, r.json.dados.loja, r.json.dados.vendedor, r.json.dados.expirada], [8000, 'Auto dono', 'rita', false]);
  const numero = (await m.pedir('GET', `/processos/${id}`, undefined, rita.cookie)).json.dados.consulta.numero, texto = JSON.stringify(r.json);
  for (const segredo of ['8500', '8940', '1500', '777', '12000', numero, id]) assert.ok(!texto.includes(segredo), segredo);
  assert.equal((await abrir('0'.repeat(32))).estado, 404); assert.equal((await abrir('x')).estado, 400);

  await m.db.query(`update proposta set valida_ate = current_date - 3`); assert.equal((await abrir(p.codigo)).json.dados.expirada, true);
  await m.db.query(`update proposta set valida_ate = current_date - ${PROPOSTA_DIAS + 2}`); assert.equal((await abrir(p.codigo)).estado, 404);
  await m.db.query(`update proposta set valida_ate = current_date + 3`);
  await m.pedir('DELETE', `/conta/consultas/${id}`, undefined, rita.cookie); await m.db.query('update consulta set cancelada_em = now() where id = $1', [id]); assert.equal((await abrir(p.codigo)).estado, 404);
  await m.db.query('update consulta set cancelada_em = null where id = $1', [id]); assert.equal((await abrir(p.codigo)).estado, 200);
  // O gerente vê e pode parar as da equipa.
  assert.equal((await m.pedir('DELETE', `/processos/${id}/propostas/${p.id}`, undefined, gil.cookie)).json.dados[0].estado, 'desativada'); assert.equal((await abrir(p.codigo)).estado, 404);
});
test('email: segue pela fila com o PDF, uma só vez, e o endereço apaga-se depois do prazo', async () => {
  const { m, rita, aprovada, propor, emails } = await loja(), id = await aprovada(), [p] = (await propor(rita, id, { email: 'Cliente@Exemplo.pt' })).json.dados;
  assert.deepEqual(emails, [{ tipo: 'proposta', id: p.id }]); assert.equal(p.enviadaEm, null);
  await propor(rita, id); assert.equal(emails.length, 1);
  const enviados: any[] = []; let falha: any = Object.assign(new Error('x'), { code: 'ECONNREFUSED' });
  const enviar = criarEnvioProposta({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { if (falha) throw falha; enviados.push(e); } }, relatorios: { criar: async () => null, proposta: async c => ({ nome: 'proposta.pdf', titulo: 't', carro: 'c', dados: Buffer.from(c) }) } });
  await assert.rejects(enviar(p.id, false), /^Error: proposta [\w-]+: ECONNREFUSED$/);
  falha = null; await enviar(p.id, false); await enviar(p.id, false);
  assert.equal(enviados.length, 1);
  const [e] = enviados;
  assert.deepEqual([e.para, e.responderPara, e.anexos[0].nome], ['cliente@exemplo.pt', rita.email, 'proposta.pdf']);
  assert.ok(e.texto.includes(`/proposta/${p.codigo}`) && e.texto.includes('Pagamos no próprio dia.')); assert.doesNotMatch(e.texto, /8500|8940|TA-/);
  const ler = async () => (await listarPropostas(m.db, id)).find(x => x.id === p.id)!;
  assert.ok((await ler()).enviadaEm);
  await m.db.query(`update proposta set valida_ate = current_date - ${PROPOSTA_DIAS - 2}`); await apagarEmailsDeClientes(m.db); assert.equal((await ler()).email, 'cliente@exemplo.pt');
  await m.db.query(`update proposta set valida_ate = current_date - ${PROPOSTA_DIAS + 2}`); await apagarEmailsDeClientes(m.db); assert.deepEqual([(await ler()).email, (await ler()).cliente], [null, 'Sr. Alves']);
});
