import test from 'node:test';
import assert from 'node:assert/strict';
import { hoje } from '../src/config/datas.ts';
import { criarEnvioConfirmacao } from '../src/services/confirmacao.service.ts';
import type { PedidoEmail } from '../src/types/fila.types.ts';
import { comContas, SEM_FILA } from './apoio/contas.ts';

type Confirmacao = Exclude<PedidoEmail, { tipo: 'proposta' }>;
async function montar(falha = false) {
  const pedidos: Confirmacao[] = [], m = await comContas({ fila: { ...SEM_FILA, abrirEmails: async () => { if (falha) throw new Error('sem fila'); return async (_t, p) => { pedidos.push(p as Confirmacao); }; } } });
  const enviados: { para: string; assunto: string; texto: string; html: string }[] = [], enviar = criarEnvioConfirmacao({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async e => { enviados.push(e as never); } } });
  return { ...m, pedidos, enviados, enviar };
}
const aviso = { zona: 'Portugal inteiro', marca: 'Peugeot', modelo: '2008', anoMin: 2022, anoMax: 2026, kmMax: 90000, precoMax: 16500, combustivel: 'hibrido', caixa: 'automatica' };
const carro = { marca: 'BMW', modelo: 'serie 3', ano: 2020, km: null, aviso: 'mensal' }, loja = { entradaEm: hoje(), precoCompra: 15432, despesas: 321, objetivo: 1234, custoDia: 5 };

test('criar um aviso do mercado envia a quem o criou o que escolheu', async () => {
  const m = await montar(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), [a] = (await m.pedir('POST', '/zona/avisos', aviso, gil.cookie)).json.dados;
  assert.deepEqual(m.pedidos, [{ tipo: 'aviso-criado', id: a.id }]); await m.enviar(m.pedidos[0]!, false);
  const [e] = m.enviados; assert.deepEqual([e!.para, e!.assunto], [gil.email, 'Aviso criado: Peugeot 2008']);
  for (const linha of ['Zona: Portugal inteiro', 'Ano: De 2022 a 2026', 'Quilómetros: Até 90.000 km', 'Preço: Até 16.500 €', 'Combustível: Híbrido', 'Caixa: Automática', `${m.siteUrl}/painel/mercado`]) assert.ok(e!.texto.includes(linha), linha);
  assert.ok(e!.html.includes('cid:mercado"') && e!.html.includes('cid:estrelas"') && !e!.html.includes('cid:stand"')); assert.doesNotMatch(e!.texto, /aconselh|recomendamos|deve /);
  // Se o aviso for eliminado antes de o email sair, já não segue.
  await m.pedir('DELETE', `/zona/avisos/${a.id}`, undefined, gil.cookie); await m.enviar(m.pedidos[0]!, false); assert.equal(m.enviados.length, 1);
});
test('um aviso só com a marca não inventa linhas', async () => {
  const m = await montar(), dono = await m.lojista('dono'); await m.pedir('POST', '/zona/avisos', { marca: 'Renault' }, dono.cookie); await m.enviar(m.pedidos[0]!, false);
  const { texto } = m.enviados[0]!; assert.match(texto, /Veículo: Renault, todos os modelos\nZona: Porto\n\n/); assert.doesNotMatch(texto, /null|undefined/);
});
test('pôr um carro na garagem envia a quem o juntou, sem o que o stand pagou nem o lucro', async () => {
  const m = await montar(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), v = (await m.pedir('POST', '/garagem', { ...carro, loja }, gil.cookie)).json.dados;
  assert.deepEqual(m.pedidos, [{ tipo: 'na-garagem', id: v.id, conta: gil.id }]); await m.enviar(m.pedidos[0]!, false);
  const [e] = m.enviados; assert.deepEqual([e!.para, e!.assunto], [gil.email, 'Na garagem: BMW Série 3 de 2020']); assert.ok(e!.html.includes('cid:garagem"'));
  for (const linha of ['Ano: 2020', 'Preço de mercado hoje: Ainda sem veículos suficientes', 'na garagem da loja Auto dono', 'todos os meses', `${m.siteUrl}/painel/garagem?carro=${v.id}`]) assert.ok(e!.texto.includes(linha), linha);
  assert.doesNotMatch(e!.texto + e!.html, /15\.?432|1\.?234|321/); assert.doesNotMatch(e!.texto, /null|undefined|Quilómetros/);
  // Quem saiu da loja já não recebe os dados dela.
  await m.db.query("update conta set tipo = 'particular', loja_id = null where id = $1", [gil.id]); await m.enviar(m.pedidos[0]!, false); assert.equal(m.enviados.length, 1);
});
test('num particular, a garagem é a dele, e um nome dado pela pessoa vai escapado', async () => {
  const m = await montar(), ana = await m.conta('ana'); await m.pedir('POST', '/garagem', { ...carro, nome: 'O <b>meu</b>', aviso: null }, ana.cookie); await m.enviar(m.pedidos[0]!, false);
  const [e] = m.enviados; assert.match(e!.texto, /já está na sua garagem\./); assert.match(e!.texto, /não tem aviso do preço/); assert.ok(!e!.html.includes('<b>meu'));
});
test('se a fila falhar, o carro e o aviso ficam guardados na mesma', async t => {
  t.mock.method(console, 'error', () => {}); const m = await montar(true), dono = await m.lojista('dono');
  assert.deepEqual([(await m.pedir('POST', '/garagem', { ...carro, loja }, dono.cookie)).estado, (await m.pedir('POST', '/zona/avisos', aviso, dono.cookie)).estado], [200, 200]);
});
test('um endereço recusado não volta à fila; uma falha passageira volta, sem o email da pessoa', async t => {
  t.mock.method(console, 'error', () => {}); const m = await montar(), ana = await m.conta('ana'); await m.pedir('POST', '/garagem', carro, ana.cookie);
  const com = (erro: object) => criarEnvioConfirmacao({ db: m.db, siteUrl: m.siteUrl, correio: { enviar: async () => { throw erro; } } })(m.pedidos[0]!, false);
  await assert.rejects(com({ code: 'ETIMEDOUT', message: ana.email }), (e: Error) => e.message.endsWith('ETIMEDOUT') && !e.message.includes('@')); await com({ code: 'EENVELOPE', responseCode: 550 });
});
