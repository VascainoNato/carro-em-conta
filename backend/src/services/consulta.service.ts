import { hoje } from '../config/datas.ts';
import { DESCONTO_PADRAO } from '../config/regras.ts';
import { quemAbre, semContas } from '../hooks/consulta.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { conversasCom, participantesDe, retirarConsulta } from '../models/chat.model.ts';
import { cancelarConsulta, estadoDaPropria, guardarConsulta, idDoNumero, listarCanceladas, listarConsultas, listarPartilhadas, lojaResponsavel, marcarPartilhada, obterCancelada, obterConsulta, reativarConsulta, renomearConsulta } from '../models/consulta.model.ts';
import { listarPartilhasDe } from '../models/partilha.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { AcessosConsulta, Consulta, ConsultaVista, PedidoConsulta, ResultadoConsulta, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { FiltroMercado } from '../types/mercado.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { avaliar } from './avaliacao.service.ts';
import { comparar, evolucao, mercado, veiculos } from './mercado.service.ts';
import { simular } from './simulacao.service.ts';

/** O mesmo que GET /mercado/veiculos dá sem se pedir outro número. */
const CARROS_POR_PAGINA = 10;

/** O mercado do modelo nesse ano, que a calculadora mostra por baixo das contas. */
async function verMercado(db: Db, { marca, modelo, ano, combustivel }: FiltroMercado) {
  const f = { marca, modelo, ano, combustivel };
  const [m, e, v] = await Promise.all([mercado(db, f), evolucao(db, f), veiculos(db, f, 1, CARROS_POR_PAGINA)]);
  return { ...m, evolucao: e, veiculos: v };
}

/** Faz as contas outra vez no servidor: o histórico nunca guarda um preço enviado pelo navegador. */
async function calcular(db: Db, p: PedidoConsulta): Promise<{ resultado: ResultadoConsulta; visto: VistoConsulta }> {
  if (p.tipo === 'comparacao') {
    const modelos = await comparar(db, p.modelos);
    return { resultado: { resultados: modelos.map(({ resumo: { anuncios, mediana } }) => ({ anuncios, mediana })) }, visto: { modelos } };
  }
  const { entrada, contas } = p;
  const [avaliacao, doMercado] = await Promise.all([avaliar(db, entrada), p.tipo === 'calculadora' ? verMercado(db, entrada) : null]);
  const { precos, analise } = avaliacao, preco = precos?.mercado ?? null;
  // Na calculadora, a pessoa pode pôr outro valor no lugar do preço do mercado.
  const mediana = (p.tipo === 'calculadora' && p.contas?.mediana) || preco;
  const simulacao = contas && mediana ? simular({ perfil: 'lojista', desconto: DESCONTO_PADRAO, ...contas, mediana }) : null;
  return {
    resultado: simulacao
      ? { mercado: preco, valor: simulacao.valor, veredicto: simulacao.veredicto }
      : { mercado: preco, valor: null, veredicto: analise && { codigo: analise.codigo, mensagem: analise.mensagem } },
    visto: { avaliacao, simulacao, ...(doMercado && { mercado: doMercado }) },
  };
}

export async function guardar(db: Db, { id, loja }: Conta, p: PedidoConsulta): Promise<Consulta> {
  const { resultado, visto } = await calcular(db, p);
  return guardarConsulta(db, { contaId: id, lojaId: loja?.id ?? null }, p, resultado, visto, hoje());
}
const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
function ouFalta<T>(c: T | null | undefined): T {
  if (!c) throw falta();
  return c;
}
/** A quem não a pode ver responde-se como se não existisse. Quem a podia abrir sabe que está cancelada, mas só quem a fez a pode reativar. */
export async function abrir(db: Db, conta: Conta, id: string): Promise<ConsultaVista> {
  const quem = quemAbre(conta), c = await obterConsulta(db, quem, id), cancelada = c ? null : await obterCancelada(db, quem, id);
  if (cancelada) throw new ErroApi(409, cancelada.propria ? 'CONSULTA_CANCELADA' : 'CONSULTA_INDISPONIVEL', 'Esta consulta está cancelada.');
  const { consulta, comContas } = ouFalta(c);
  return comContas ? consulta : semContas(consulta);
}
/** Com as mesmas regras de acesso que abrir pelo id. */
export async function procurarNumero(db: Db, conta: Conta, numero: string): Promise<Consulta> {
  const c: Consulta & { visto?: unknown } = await abrir(db, conta, ouFalta(await idDoNumero(db, numero)));
  delete c.visto;
  return c;
}
export async function partilhar(db: Db, contaId: string, id: string): Promise<Consulta> {
  return ouFalta(await marcarPartilhada(db, contaId, id));
}
export const listar = (db: Db, contaId: string, estado: 'ativas' | 'canceladas') => (estado === 'canceladas' ? listarCanceladas : listarConsultas)(db, contaId);

/** Quem tem o chat aberto vê logo a diferença no cartão. */
async function avisarConversas({ db, avisos }: ContextoContas, consulta: string) {
  for (const { conversa, participantes } of await conversasCom(db, consulta)) avisos.enviar(participantes, { tipo: 'consulta', conversa });
}
/** Sai da lista e deixa de abrir para toda a gente, mas fica guardada. */
export async function cancelar(ctx: ContextoContas, contaId: string, id: string): Promise<null> {
  if (await cancelarConsulta(ctx.db, contaId, id)) await avisarConversas(ctx, id);
  else if (!(await estadoDaPropria(ctx.db, contaId, id))) throw falta();
  return null;
}
export async function reativar(ctx: ContextoContas, contaId: string, id: string): Promise<Consulta> {
  const c = ouFalta(await reativarConsulta(ctx.db, contaId, id));
  await avisarConversas(ctx, id);
  return c;
}
export async function renomear(ctx: ContextoContas, contaId: string, id: string, nome: string | null): Promise<Consulta> {
  const c = ouFalta(await renomearConsulta(ctx.db, contaId, id, nome));
  await avisarConversas(ctx, id);
  return c;
}

async function exigirAtiva(db: Db, contaId: string, id: string) {
  if ((await estadoDaPropria(db, contaId, id)) !== 'ativa') throw falta();
}
export async function acessos(db: Db, contaId: string, id: string): Promise<AcessosConsulta> {
  await exigirAtiva(db, contaId, id);
  const [responsavel, conversas, links] = await Promise.all([lojaResponsavel(db, id), listarPartilhadas(db, contaId, id), listarPartilhasDe(db, id)]);
  return { responsavel, conversas, links };
}
/** Apaga as mensagens com a consulta nessa conversa, e os PDF delas. */
export async function retirarAcesso(ctx: ContextoContas, contaId: string, id: string, conversa: string): Promise<null> {
  await exigirAtiva(ctx.db, contaId, id);
  const retiradas = await retirarConsulta(ctx.db, contaId, id, conversa), pessoas = await participantesDe(ctx.db, conversa);
  for (const m of retiradas) {
    if (m.anexo && m.loja) await ctx.ficheiros.apagar(m.loja, m.anexo);
    ctx.avisos.enviar(pessoas, { tipo: 'apagada', conversa, id: m.id });
  }
  return null;
}
