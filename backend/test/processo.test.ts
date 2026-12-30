import test from 'node:test';
import assert from 'node:assert/strict';
import { acoesPara, TRANSICOES } from '../src/config/processos.ts';
import { COLUNAS } from '../src/types/processo.types.ts';
import { comContas } from './apoio/contas.ts';

type M = Awaited<ReturnType<typeof comContas>>;
type P = { id: string; cookie: string };
const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const contas = { operacao: 'comprar', objetivo: 1500, reparacao: 500, preco: 9000, iva: true };
const CORRECAO = { objetivo: 1000, objetivoEm: 'euros', reparacao: 800, iva: true };

/** Uma consulta de compra com o preço de mercado indicado, sem depender dos anúncios. */
async function consulta(m: M, p: P, mercado: number | null = 12000, corpo: object = { entrada, contas }) {
  const { id } = (await m.pedir('POST', '/conta/consultas', corpo, p.cookie)).json.dados;
  if (mercado) await m.db.query(`update consulta set resultado = $2::jsonb where id = $1`, [id, JSON.stringify({ mercado, valor: 8940, veredicto: { codigo: 'so-se-baixar', mensagem: 'Só se baixar 60 €' } })]);
  return id as string;
}
async function loja() {
  const emails: number[] = [], m = await comContas({ fila: { abrir: async () => async () => {}, abrirEmails: async () => async () => {}, abrirAvisos: async () => async (_t, id) => { emails.push(id); } } });
  const dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), rita = await m.vendedor('rita', dono), ze = await m.vendedor('ze', dono);
  const ver = (id: string, p: P) => m.pedir('GET', `/processos/${id}`, undefined, p.cookie), agir = (id: string, p: P, corpo: object) => m.pedir('POST', `/processos/${id}/acoes`, corpo, p.cookie);
  const quadro = async (p: P, coluna: string, mais = '') => (await m.pedir('GET', `/processos?coluna=${coluna}${mais}`, undefined, p.cookie)).json;
  const sino = async (p: P) => (await m.pedir('GET', '/notificacoes', undefined, p.cookie)).json.dados.filter((n: any) => n.tipo.startsWith('avaliacao')) as any[];
  return { m, dono, gil, rita, ze, ver, agir, quadro, sino, emails };
}

test('transições: o autor e o gerente só fazem o que lhes cabe em cada estado', () => {
  const autor = { autor: true, gerente: false }, gerente = { autor: false, gerente: true };
  assert.deepEqual(acoesPara('consulta', autor, COLUNAS), ['pedir', 'propor', 'perder']); assert.deepEqual(acoesPara('consulta', gerente, COLUNAS), []);
  assert.deepEqual(acoesPara('avaliacao', gerente, COLUNAS), ['aprovar', 'devolver', 'recusar']); assert.deepEqual(acoesPara('avaliacao', autor, COLUNAS), ['perder']);
  assert.deepEqual(acoesPara('aprovada', autor, COLUNAS), ['propor', 'fechar', 'perder']); assert.deepEqual(acoesPara('proposta', autor, COLUNAS), ['fechar', 'perder']);
  assert.deepEqual(acoesPara('feito', autor, COLUNAS), ['propor']); assert.deepEqual(acoesPara('recusada', autor, COLUNAS), ['pedir']); assert.deepEqual(acoesPara('feito', gerente, COLUNAS), []);
  for (const t of Object.values(TRANSICOES)) assert.ok(!t.de.includes(t.para), 'nenhuma ação fica no mesmo estado');
});
test('acesso: sem sessão, particular, outra loja e colega não veem nem mudam', async () => {
  const { m, rita, ze, ver, agir, quadro } = await loja(), outro = await m.lojista('outro'), ana = await m.conta('ana'), id = await consulta(m, rita);
  assert.equal((await m.pedir('GET', `/processos/${id}`)).estado, 401); assert.equal((await ver(id, ana)).json.erro.codigo, 'SEM_PERMISSAO');
  for (const p of [ze, outro]) { assert.equal((await ver(id, p)).estado, 404); assert.equal((await agir(id, p, { acao: 'propor', versao: 0 })).estado, 404); }
  // Pedir as de um colega dá só as próprias.
  assert.equal((await quadro(ze, 'consultas', `&pessoa=${rita.id}`)).meta.total, 0); assert.equal((await quadro(rita, 'consultas')).meta.total, 1);
});
test('percurso: pedir, corrigir e aprovar, proposta e negócio feito, com o histórico e o original', async () => {
  const { m, dono, gil, rita, ver, agir, quadro, sino, emails } = await loja(), id = await consulta(m, rita);
  const pedida = (await agir(id, rita, { acao: 'pedir', versao: 0, mensagem: 'Cliente à espera' })).json.dados;
  assert.deepEqual([pedida.processo.estado, pedida.processo.versao, pedida.processo.acoes], ['avaliacao', 1, ['perder']]);
  // O dono e o gerente são avisados, mas o email segue só para o gerente.
  for (const p of [gil, dono]) assert.deepEqual((await sino(p)).map(n => [n.tipo, n.pessoa, n.dados.mensagem]), [['avaliacao-pedida', 'rita', 'Cliente à espera']]);
  assert.deepEqual(emails, [(await sino(gil))[0].id]);
  assert.deepEqual((await quadro(dono, 'avaliacao')).dados[0].processo.acoes, ['aprovar', 'devolver', 'recusar']);
  assert.equal((await agir(id, rita, { acao: 'aprovar', versao: 1 })).estado, 403);

  const previsto = (await m.pedir('POST', `/processos/${id}/contas`, CORRECAO, gil.cookie)).json.dados;
  // 12000 com 5% de negociação, menos 1,23 x (1000 + 800).
  assert.equal(previsto.valor, 9186); assert.equal(previsto.veredicto.codigo, 'compensa');
  const aprovada = (await agir(id, gil, { acao: 'aprovar', versao: 1, contas: CORRECAO })).json.dados;
  assert.deepEqual([aprovada.processo.estado, aprovada.processo.aprovada, aprovada.consulta.valor, aprovada.valorInicial, aprovada.consulta.contas.reparacao], ['aprovada', true, 9186, 8940, 800]);
  const { antes, depois } = aprovada.eventos[0].dados;
  assert.deepEqual([antes.valor, antes.reparacao, depois.valor, depois.reparacao], [8940, 500, 9186, 800]);
  assert.deepEqual((await sino(rita)).map(n => [n.dados.decisao, n.dados.carro, n.dados.caminho]), [['aprovada', 'Renault Clio de 2018', `/comprar/profissional?passo=resultado&consulta=${id}`]]);
  assert.equal(emails.length, 2);
  // O resultado que se viu nesse dia não muda.
  assert.equal((await m.pedir('GET', `/conta/consultas/${id}`, undefined, rita.cookie)).json.dados.valor, 8940);

  await agir(id, rita, { acao: 'propor', versao: 2 });
  assert.equal((await agir(id, rita, { acao: 'fechar', versao: 3 })).json.erro.campos[0].campo, 'precoFinal');
  const feito = (await agir(id, rita, { acao: 'fechar', versao: 3, precoFinal: 9100 })).json.dados;
  assert.deepEqual([feito.processo.estado, feito.processo.precoFinal, feito.processo.aprovada, feito.eventos.map((e: any) => e.acao)], ['feito', 9100, true, ['fechar', 'propor', 'aprovar', 'pedir']]);
  assert.equal((await quadro(gil, 'concluidas')).dados[0].processo.precoFinal, 9100);
  // Um engano desfaz-se.
  const volta = (await agir(id, rita, { acao: 'propor', versao: 4 })).json.dados.processo; assert.deepEqual([volta.estado, volta.precoFinal], ['proposta', null]);
  assert.equal((await ver(id, gil)).json.dados.eventos.length, 5);
});
test('versão antiga: a segunda pessoa é avisada e nada se perde', async () => {
  const { m, dono, gil, rita, ver, agir } = await loja(), id = await consulta(m, rita);
  await agir(id, rita, { acao: 'pedir', versao: 0 });
  const [a, b] = await Promise.all([agir(id, gil, { acao: 'aprovar', versao: 1 }), agir(id, dono, { acao: 'recusar', versao: 1, mensagem: 'Muito caro' })]);
  assert.deepEqual([a, b].map(r => r.estado).sort(), [200, 409]); assert.equal([a, b].find(r => r.estado === 409)!.json.erro.codigo, 'PROCESSO_MUDOU');
  assert.equal((await ver(id, dono)).json.dados.eventos.length, 2);
});
test('devolver e recusar pedem o motivo; pedir outra vez pode trazer contas novas e a aprovação deixa de valer', async () => {
  const { m, gil, rita, agir, sino } = await loja(), id = await consulta(m, rita);
  await agir(id, rita, { acao: 'pedir', versao: 0 });
  for (const pedido of [undefined, {}, { cor: 'azul' }, { outro: ' ' }, { preco: { ate: 0 } }, { preco: { de: 9000, ate: 8000 } }, { reparacao: -1 }]) assert.equal((await agir(id, gil, { acao: 'devolver', versao: 1, mensagem: 'x', pedido })).estado, 400, JSON.stringify(pedido));
  assert.equal((await agir(id, gil, { acao: 'recusar', versao: 1, mensagem: ' ' })).json.erro.campos[0].campo, 'mensagem');
  await agir(id, gil, { acao: 'aprovar', versao: 1, valor: 8500 });
  const devolvida = (await agir(id, gil, { acao: 'devolver', versao: 2, pedido: { outro: 'Falta a pintura' } })).json.dados; assert.deepEqual([devolvida.processo.estado, devolvida.processo.aprovada, devolvida.consulta.valor], ['alteracoes', false, 8500]);
  const outra = (await agir(id, rita, { acao: 'pedir', versao: 3, contas: { ...CORRECAO, reparacao: 1200 } })).json.dados;
  assert.deepEqual([outra.processo.estado, outra.consulta.valor], ['avaliacao', Math.round(11400 - 1.23 * 2200)]);
  await agir(id, gil, { acao: 'recusar', versao: 4, mensagem: 'Não compensa' });
  assert.deepEqual((await sino(rita)).map(n => n.dados.decisao), ['recusada', 'alteracoes', 'aprovada']);
});
test('o preço a apresentar: quem pede indica-o, o gerente pede pontos com valores e aceitá-los aprova a consulta', async () => {
  const { m, dono, gil, rita, ze, ver, agir, sino } = await loja(), id = await consulta(m, rita), aceites = async (p: P) => (await m.pedir('GET', '/notificacoes', undefined, p.cookie)).json.dados.filter((n: any) => n.tipo === 'alteracoes-aceites').length;
  for (const posicao of [{ de: 9000, ate: 8000 }, { de: 8000, ate: 8000 }, { ate: 0 }, { de: 8000 }]) assert.equal((await agir(id, rita, { acao: 'pedir', versao: 0, posicao })).estado, 400, JSON.stringify(posicao));
  const pedida = (await agir(id, rita, { acao: 'pedir', versao: 0, posicao: { de: 8000, ate: 8800 } })).json.dados; assert.deepEqual([pedida.processo.posicao, pedida.eventos[0].dados.preco], [{ de: 8000, ate: 8800 }, { de: 8000, ate: 8800 }]);

  // 12000 com 5% de negociação menos 8800, sem o IVA da margem, menos 500 de despesas.
  const visto = (await m.pedir('POST', `/processos/${id}/preco`, { preco: { de: 8000, ate: 9000 } }, gil.cookie)).json.dados;
  assert.deepEqual([visto.de.lucro, visto.ate.lucro, visto.ate.mercado, visto.de.veredicto.codigo, visto.ate.veredicto.codigo], [Math.round(3400 / 1.23 - 500), Math.round(2400 / 1.23 - 500), { diferenca: -3000, percentagem: -25 }, 'compensa', 'so-se-baixar']);
  assert.equal((await m.pedir('POST', `/processos/${id}/preco`, { preco: { ate: 9000 }, contas: CORRECAO }, gil.cookie)).json.dados.ate.lucro, Math.round(2400 / 1.23 - 800));
  assert.equal((await m.pedir('POST', `/processos/${id}/preco`, { preco: { ate: 9000 } }, ze.cookie)).estado, 404);

  assert.equal((await agir(id, gil, { acao: 'devolver', versao: 1, pedido: { lucro: { objetivo: 90000, objetivoEm: 'euros' } } })).json.erro.campos[0].campo, 'objetivo');
  const pedido = { preco: { de: 7500, ate: 8200 }, reparacao: 800 }, devolvida = (await agir(id, gil, { acao: 'devolver', versao: 1, pedido })).json.dados;
  assert.deepEqual([devolvida.processo.pedido, devolvida.eventos[0].dados.agora.preco, devolvida.eventos[0].dados.agora.contas.reparacao, (await sino(rita))[0].dados.pontos], [pedido, { de: 8000, ate: 8800 }, 500, ['preco', 'reparacao']]);
  assert.deepEqual((await ver(id, rita)).json.dados.processo.acoes, ['pedir', 'aceitar', 'perder']); assert.ok(!(await ver(id, gil)).json.dados.processo.acoes.includes('aceitar'));
  assert.equal((await agir(id, gil, { acao: 'aceitar', versao: 2 })).estado, 403); assert.equal((await agir(id, rita, { acao: 'aceitar', versao: 1 })).estado, 409);
  // Valores enviados com a resposta não contam: valem os do gerente.
  const aceite = (await agir(id, rita, { acao: 'aceitar', versao: 2, valor: 99999, minimo: 1 })).json.dados;
  assert.deepEqual([aceite.processo.estado, aceite.processo.aprovada, aceite.consulta.valor, aceite.processo.minimo, aceite.consulta.contas.reparacao, aceite.processo.pedido, aceite.proposta], ['aprovada', true, 8200, 7500, 800, null, { operacao: 'comprar', outrasContas: false, pode: 'sim', maximo: 8200, minimo: null, aprovado: { de: 7500, ate: 8200 } }]);
  assert.deepEqual([await aceites(gil), await aceites(dono)], [1, 0]);
  assert.equal((await m.pedir('GET', '/loja/desempenho?dias=30', undefined, dono.cookie)).json.dados.totais.aprovadas, 1);
});
test('um ponto só em texto volta ao gerente; mover de coluna não perde o preço; uma linha antiga continua a abrir', async () => {
  const { m, dono, gil, rita, ver, agir } = await loja(), id = await consulta(m, rita); await agir(id, rita, { acao: 'pedir', versao: 0, posicao: { ate: 8800 } });
  await agir(id, gil, { acao: 'devolver', versao: 1, pedido: { reparacao: 700, carro: 'Confirme a versão' } });
  assert.deepEqual((await ver(id, rita)).json.dados.processo.acoes, ['pedir', 'perder']); assert.equal((await agir(id, rita, { acao: 'aceitar', versao: 2 })).estado, 403);
  await m.db.query('update processo set pedido = null where consulta_id = $1', [id]); assert.deepEqual((await ver(id, rita)).json.dados.processo.acoes, ['pedir', 'perder']);
  assert.equal((await agir(id, rita, { acao: 'pedir', versao: 2, posicao: { ate: 8700 } })).json.dados.processo.pedido, null);
  assert.equal((await agir(id, gil, { acao: 'aprovar', versao: 3, valor: 8000, minimo: 8000 })).json.erro.campos[0].campo, 'minimo');
  await agir(id, gil, { acao: 'aprovar', versao: 3, valor: 8000, minimo: 7000 });
  const { colunas } = (await m.pedir('GET', '/loja/quadro', undefined, dono.cookie)).json.dados, novas = [...colunas.slice(0, -1).map((c: any) => ({ id: c.id, nome: c.nome })), { id: null, nome: 'Na oficina' }, { id: 'concluidas', nome: 'Concluídas' }];
  const quadro = (await m.pedir('PUT', '/loja/quadro', { versao: 0, colunas: novas, destinos: {} }, dono.cookie)).json.dados, oficina = quadro.colunas.find((c: any) => c.nome === 'Na oficina').id;
  const movida = (await agir(id, rita, { acao: 'mover', versao: 4, coluna: oficina })).json.dados; assert.deepEqual([movida.processo.minimo, movida.processo.posicao, movida.proposta.aprovado], [7000, { de: null, ate: 8700 }, { de: 7000, ate: 8000 }]);
  const semMercado = await consulta(m, rita, null, { entrada: { ...entrada, ano: 2016 }, contas }); await agir(semMercado, rita, { acao: 'pedir', versao: 0 });
  assert.equal((await agir(semMercado, gil, { acao: 'devolver', versao: 1, pedido: { reparacao: 100 } })).json.erro.campos[0].campo, 'pedido');
  assert.equal((await agir(semMercado, gil, { acao: 'devolver', versao: 1, pedido: { preco: { ate: 5000 } } })).estado, 200);
  assert.equal((await agir(semMercado, rita, { acao: 'aceitar', versao: 2 })).json.dados.consulta.valor, 5000);
});
test('sem gerente, o pedido vai para o dono; quem pede não se avisa a si próprio', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), rita = await m.vendedor('rita', dono), sino = async (p: P) => (await m.pedir('GET', '/notificacoes', undefined, p.cookie)).json.dados.filter((n: any) => n.tipo === 'avaliacao-pedida').length;
  await m.pedir('POST', `/processos/${await consulta(m, rita)}/acoes`, { acao: 'pedir', versao: 0 }, rita.cookie); assert.equal(await sino(dono), 1);
  await m.pedir('POST', `/processos/${await consulta(m, dono)}/acoes`, { acao: 'pedir', versao: 0 }, dono.cookie); assert.equal(await sino(dono), 1);
});
test('congelada: repetir a consulta no mesmo dia cria outra, e cancelar e reativar não desfazem isso', async () => {
  const { m, rita, agir, quadro } = await loja(), id = await consulta(m, rita);
  assert.equal(await consulta(m, rita), id, 'sem processo, é a mesma');
  await agir(id, rita, { acao: 'propor', versao: 0 });
  const nova = await consulta(m, rita); assert.notEqual(nova, id);
  await m.pedir('DELETE', `/conta/consultas/${id}`, undefined, rita.cookie); assert.equal((await quadro(rita, 'proposta')).meta.total, 0);
  await m.pedir('POST', `/conta/consultas/${id}/reativar`, undefined, rita.cookie); assert.equal((await quadro(rita, 'proposta')).meta.total, 1);
  assert.equal(await consulta(m, rita), nova);
  const lista = (await m.pedir('GET', '/conta/consultas', undefined, rita.cookie)).json.dados; assert.deepEqual(lista.map((c: any) => c.estado ?? 'consulta').sort(), ['consulta', 'proposta']);
});
test('perdido: precisa de motivo; sem preço de mercado, o gerente tem de escrever o valor', async () => {
  const { m, gil, rita, agir } = await loja(), id = await consulta(m, rita, null);
  assert.equal((await agir(id, rita, { acao: 'perder', versao: 0, motivo: 'azar' })).json.erro.campos[0].campo, 'motivo');
  await agir(id, rita, { acao: 'pedir', versao: 0 });
  for (const corpo of [{}, { contas: CORRECAO }]) assert.equal((await agir(id, gil, { acao: 'aprovar', versao: 1, ...corpo })).json.erro.campos[0].campo, 'valor');
  const r = (await agir(id, gil, { acao: 'aprovar', versao: 1, valor: 8000 })).json.dados; assert.deepEqual([r.consulta.valor, r.consulta.veredicto.codigo], [8000, 'acima-do-limite']);
  const p = (await agir(id, rita, { acao: 'perder', versao: 2, motivo: 'preco', mensagem: 'Pedia mais' })).json.dados; assert.deepEqual([p.processo.motivo, p.eventos[0].mensagem], ['preco', 'Pedia mais']);
});
test('contas impossíveis não se aprovam, e a percentagem respeita os limites', async () => {
  const { m, gil, rita, agir } = await loja(), id = await consulta(m, rita); await agir(id, rita, { acao: 'pedir', versao: 0 });
  assert.equal((await agir(id, gil, { acao: 'aprovar', versao: 1, contas: { ...CORRECAO, objetivo: 90000 } })).json.erro.campos[0].campo, 'objetivo');
  assert.equal((await agir(id, gil, { acao: 'aprovar', versao: 1, contas: { ...CORRECAO, objetivo: 95, objetivoEm: 'percentagem-venda' } })).estado, 400);
});
test('limite de compra: avisa no cartão, não impede, e só o muda quem gere a pessoa', async () => {
  const { m, dono, gil, rita, ze, ver, agir } = await loja(), id = await consulta(m, rita), limite = (p: P, de: P, v: number | null) => m.pedir('PUT', `/loja/colaboradores/${de.id}/limite`, { limite: v }, p.cookie);
  assert.deepEqual([(await limite(gil, rita, 8000)).estado, (await limite(gil, gil, 8000)).estado, (await limite(dono, gil, 8000)).estado, (await limite(ze, rita, 1)).estado, (await limite(dono, rita, 0)).estado], [200, 404, 200, 403, 400]);
  assert.equal((await ver(id, rita)).json.dados.processo.acimaDoLimite, 8000);
  assert.equal((await agir(id, rita, { acao: 'propor', versao: 0 })).estado, 200);
  await limite(gil, rita, 9000); assert.equal((await ver(id, rita)).json.dados.processo.acimaDoLimite, null, 'o próprio limite ainda serve');
  assert.equal((await m.pedir('GET', '/loja/colaboradores', undefined, gil.cookie)).json.dados.colaboradores.find((c: any) => c.id === rita.id).limiteCompra, 9000);
});
test('quadro: por pessoa e período, sem comparações nem consultas de fora da loja; o que está por resolver aparece sempre', async () => {
  const { m, dono, rita, ze, agir, quadro } = await loja(), a = await consulta(m, rita), b = await consulta(m, ze);
  await m.pedir('POST', '/conta/consultas', { tipo: 'comparacao', modelos: [{ marca: 'Renault', modelo: 'clio' }, { marca: 'BMW', modelo: 'serie 1' }] }, rita.cookie);
  assert.equal((await quadro(dono, 'consultas')).meta.total, 2); assert.deepEqual((await quadro(dono, 'consultas', `&pessoa=${ze.id}`)).dados.map((c: any) => [c.autor.nome, c.consulta.id]), [['ze', b]]);
  await agir(a, rita, { acao: 'pedir', versao: 0 });
  await m.db.query("update consulta set feita_em = now() - interval '60 days'"); await m.db.query("update processo set mudou_em = now() - interval '60 days'");
  assert.deepEqual([(await quadro(dono, 'consultas')).meta.total, (await quadro(dono, 'consultas', '&dias=90')).meta.total, (await quadro(dono, 'avaliacao')).meta.total], [0, 1, 1]);
  assert.equal((await quadro(dono, 'consultas', '&dias=90&quantos=0')).erro.codigo, 'PEDIDO_INVALIDO');
});

test('mudanças de estado: avisam quem a fez ou, se foi essa pessoa, quem decide; sem email e nunca o próprio', async () => {
  const { m, dono, gil, rita, ze, agir, emails } = await loja(), id = await consulta(m, rita);
  const mudou = async (p: P) => (await m.pedir('GET', '/notificacoes', undefined, p.cookie)).json.dados.filter((n: any) => n.tipo === 'processo-mudou').map((n: any) => [n.pessoa, n.dados.estado, n.dados.passo]);
  await agir(id, rita, { acao: 'propor', versao: 0 }); await agir(id, rita, { acao: 'perder', versao: 1, motivo: 'preco' });
  const esperado = [['rita', 'perdido', 'Concluídas'], ['rita', 'proposta', 'Proposta ao cliente']];
  assert.deepEqual([await mudou(dono), await mudou(gil), await mudou(rita), await mudou(ze)], [esperado, esperado, [], []]);
  // O gerente muda-a de coluna: só quem a fez é avisado, com o nome que a loja deu.
  const { colunas, versao } = (await m.pedir('GET', '/loja/quadro', undefined, dono.cookie)).json.dados;
  const novo = (await m.pedir('PUT', '/loja/quadro', { versao, colunas: [colunas[0], { id: null, nome: 'Na oficina' }, ...colunas.slice(1)].map((c: any) => ({ id: c.id, nome: c.nome })), destinos: {} }, dono.cookie)).json.dados;
  const outra = await consulta(m, rita), r = await agir(outra, gil, { acao: 'mover', versao: 0, coluna: novo.colunas.find((c: any) => c.nome === 'Na oficina').id });
  assert.equal(r.estado, 200); assert.deepEqual([await mudou(rita), (await mudou(dono)).length], [[['gil', 'propria', 'Na oficina']], 2]);
  assert.equal(emails.length, 0);
});
