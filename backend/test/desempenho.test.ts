import test from 'node:test';
import assert from 'node:assert/strict';
import { lucroDoNegocio } from '../src/services/simulacao.service.ts';
import { comContas } from './apoio/contas.ts';

const entrada = { operacao: 'comprar', marca: 'Renault', modelo: 'clio', ano: 2018, km: 80000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 };
const COMPRA = { entrada, contas: { operacao: 'comprar', objetivo: 1500, reparacao: 500, preco: 9000, iva: true } };
const VENDA = { entrada: { ...entrada, operacao: 'vender', preco: null }, contas: { operacao: 'vender', objetivo: 1500, reparacao: 500, preco: 8000, iva: true } };

test('lucro de um negócio feito: com o preço final, e null quando falta um dos preços', () => {
  const n = { reparacao: 500, iva: true, pago: 8000, mediana: 12000 };
  // (11690 - 8000) / 1,23 - 500; (12000 x 0,95 - 9000) / 1,23 - 500; sem margem não há IVA.
  assert.equal(lucroDoNegocio({ ...n, operacao: 'vender' }, 11690), 2500); assert.equal(lucroDoNegocio({ ...n, operacao: 'comprar' }, 9000), 1451); assert.equal(lucroDoNegocio({ ...n, operacao: 'vender' }, 7000), -1500);
  assert.equal(lucroDoNegocio({ ...n, operacao: 'vender', pago: null }, 9000), null); assert.equal(lucroDoNegocio({ ...n, operacao: 'comprar', mediana: null }, 9000), null);
});

test('desempenho: conta por pessoa e período, e diz o que ficou fora da margem', async () => {
  const m = await comContas(), dono = await m.lojista('dono'), gil = await m.gerente('gil', dono), rita = await m.vendedor('rita', dono), ze = await m.vendedor('ze', dono), outro = await m.lojista('outro');
  type P = { id: string; cookie: string };
  const nova = async (p: P, corpo: object, mercado: number | null = 12000) => {
    const { id } = (await m.pedir('POST', '/conta/consultas', corpo, p.cookie)).json.dados;
    await m.db.query(`update consulta set resultado = $2::jsonb, chave = chave || id where id = $1`, [id, JSON.stringify({ mercado, valor: 8940, veredicto: null })]); return id as string;
  };
  const agir = async (p: P, id: string, versao: number, corpo: object) => assert.equal((await m.pedir('POST', `/processos/${id}/acoes`, { versao, ...corpo }, p.cookie)).estado, 200);
  const ver = async (p: P, mais = '') => (await m.pedir('GET', `/loja/desempenho?${mais}`, undefined, p.cookie)).json;

  const venda = await nova(rita, VENDA), compra = await nova(rita, COMPRA), semMercado = await nova(ze, COMPRA, null), perdida = await nova(ze, COMPRA), antiga = await nova(ze, COMPRA); await nova(ze, COMPRA); await nova(outro, COMPRA);
  await agir(rita, compra, 0, { acao: 'pedir' }); await agir(gil, compra, 1, { acao: 'aprovar', contas: { objetivo: 1000, objetivoEm: 'euros', reparacao: 500, iva: true } });
  await m.db.query(`update processo_evento set criado_em = criado_em - interval '30 minutes' where acao = 'pedir'`);
  await agir(rita, compra, 2, { acao: 'fechar', precoFinal: 9000 });
  await agir(rita, venda, 0, { acao: 'propor' }); await agir(rita, venda, 1, { acao: 'fechar', precoFinal: 11690 });
  await agir(ze, semMercado, 0, { acao: 'propor' }); await agir(ze, semMercado, 1, { acao: 'fechar', precoFinal: 8500 });
  await agir(ze, perdida, 0, { acao: 'perder', motivo: 'preco' });
  await agir(ze, antiga, 0, { acao: 'perder', motivo: 'desistiu' }); await m.db.query(`update consulta set feita_em = now() - interval '80 days' where id = $1`, [antiga]); await m.db.query(`update processo set mudou_em = now() - interval '60 days' where consulta_id = $1`, [antiga]);

  const { totais: t, pessoas, motivos, estados, serie, passo } = (await ver(gil)).dados;
  assert.deepEqual([t.consultas, t.pedidas, t.aprovadas, t.corrigidas, t.recusadas, t.feitos, t.perdidos, t.taxa, t.resposta], [5, 1, 1, 1, 0, 3, 1, 75, 30]);
  assert.deepEqual([t.compras, t.vendas], [{ numero: 2, valor: 17500 }, { numero: 1, valor: 11690 }]);
  assert.deepEqual([t.margemVendas, t.margemPrevista], [{ total: 2500, negocios: 1, foraDasContas: 0 }, { total: 1451, negocios: 1, foraDasContas: 1 }]);
  assert.deepEqual(pessoas.slice(0, 2).map((p: any) => [p.nome, p.consultas, p.feitos, p.perdidos, p.taxa, p.margemVendas]), [['rita', 2, 2, 0, 100, 2500], ['ze', 3, 1, 1, 50, 0]]); assert.equal(pessoas.length, 4);
  assert.deepEqual([motivos, passo, serie.length], [[{ motivo: 'preco', total: 1 }], 'dia', 31]);
  assert.deepEqual(Object.fromEntries(estados.map((e: any) => [e.estado, e.total])), { consulta: 1, feito: 3, perdido: 1 });
  assert.deepEqual([serie.reduce((s: number, x: any) => s + x.consultas, 0), serie.at(-1).feitos], [5, 3]);

  const doZe = (await ver(dono, `pessoa=${ze.id}&dias=90`)).dados; assert.deepEqual([doZe.totais.consultas, doZe.totais.perdidos, doZe.pessoas.length, doZe.passo], [4, 2, 1, 'semana']);
  assert.equal((await ver(dono, 'dias=365')).dados.passo, 'mes');
  // Pedir alguém de outra loja não mostra nada dela.
  const deFora = (await ver(dono, `pessoa=${outro.id}`)).dados; assert.deepEqual([deFora.totais.consultas, deFora.pessoas], [0, []]);
  assert.equal((await ver(rita)).erro.codigo, 'SEM_PERMISSAO'); assert.equal((await ver(dono, 'dias=0')).erro.codigo, 'PEDIDO_INVALIDO');
});
