import { funcoesCom, pode } from '../config/permissoes.ts';
import { DIAS_ENTRE_EMAILS, DIAS_PARA_PERGUNTAR, MUDANCAS, SOLICITACOES_POR_DIA, ZONAS_DE_STANDS } from '../config/solicitacoes.ts';
import { quemAbre } from '../hooks/consulta.hook.ts';
import { nomeDoPedido } from '../hooks/garagem.hook.ts';
import { metaDaPagina } from '../hooks/pagina.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { quemTrata } from '../models/atendimento.model.ts';
import { pessoasNasConversas } from '../models/conversaCliente.model.ts';
import { obterConsulta } from '../models/consulta.model.ts';
import { pessoasCom } from '../models/loja.model.ts';
import { confirmarInteresse, contarStands, entregar, gravarSolicitacao, listarSolicitacoes, marcarPerguntadas, mostraNome, mudarEstado, obterSolicitacao, porEncerrar, quemAvisar, temPorEncerrar, tirarNomeDosAvisos, trancarSolicitacoes, zonaDaConta } from '../models/solicitacao.model.ts';
import { lerPartilha } from '../models/stands.model.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Avisar } from '../types/notificacao.types.ts';
import type { Fatia, MetaPagina } from '../types/pagina.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { CarroPedido, EstadoSolicitacao, FiltroSolicitacoes, NovaSolicitacao, OpcoesSolicitacao, Solicitacao } from '../types/solicitacao.types.ts';
import { localDaConta } from './morada.service.ts';
import { comAvisos, type ContextoAvisos } from './notificacao.service.ts';

type Ctx = Pick<ContextoContas, 'db' | 'fila' | 'avisos' | 'moradas' | 'partilhaStands'>;
/** Só particulares, e só com a partilha aberta neste servidor (ver PARTILHA_STANDS em config/env.ts). */
export const podePedir = (ctx: Pick<Ctx, 'partilhaStands'>, conta: Conta) => ctx.partilhaStands && pode(conta.tipo, 'solicitacoes:fazer');

const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Esta solicitação já não existe.');
const fechado = () => new ErroApi(403, 'SEM_PERMISSAO', 'O envio de pedidos a stands não está disponível para a sua conta.');
const invalido = (mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', mensagem);

/** Só uma compra ou venda, de quem quer mesmo comprar ou vender. O modelo pode estar por escolher: o stand ajuda. */
function carroPedido(c: Consulta): { operacao: 'comprar' | 'vender'; carro: CarroPedido } | null {
  if (c.tipo !== 'avaliacao' || c.interesse?.intencao !== 'negocio') return null;
  const { operacao, marca, modelo, ano, anoMin = null, anoMax = null, km, kmMin = null, kmMax = null, combustivel = null, caixa = null } = c.entrada;
  return { operacao, carro: { marca, modelo, ano, anoMin, anoMax, km, kmMin, kmMax, combustivel, caixa } };
}
async function minhaConsulta(db: Db, conta: Conta, id: string): Promise<Consulta> {
  const a = await obterConsulta(db, quemAbre(conta), id);
  if (!a?.propria) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
  return a.consulta;
}

export async function opcoes(ctx: Ctx, conta: Conta, consulta: string): Promise<OpcoesSolicitacao> {
  const { db } = ctx, [c, zona, solicitacao, partilha] = await Promise.all([minhaConsulta(db, conta, consulta), zonaDaConta(db, conta.id), porEncerrar(db, conta.id, { consulta }), lerPartilha(db, conta.id)]);
  const aberto = podePedir(ctx, conta) && partilha !== 'nunca';
  return { pode: aberto && carroPedido(c) !== null, faltaIntencao: aberto && c.tipo === 'avaliacao' && c.interesse?.intencao !== 'negocio', zona, zonas: ZONAS_DE_STANDS, prazo: c.interesse?.prazo ?? null, solicitacao };
}
export const alcance = async (db: Db, zonas: string[] | null): Promise<{ stands: number }> => ({ stands: await contarStands(db, zonas) });

/** Entrega a quem ainda não a tinha e avisa. Os stands ficam a saber o veículo, o concelho, o prazo e o primeiro nome: nunca o resto do contacto, nem os preços. Devolve a quantos chegou. */
async function entregarEAvisar(t: Db, avisar: Avisar, conta: Conta, s: Solicitacao): Promise<number> {
  const lojas = await entregar(t, s.id);
  if (!lojas.length) return 0;
  const nome = await mostraNome(t, s.id) ? conta.nome.trim().split(/\s+/)[0] : undefined;
  const dados = { ...(nome && { nome }), solicitacao: s.id, carro: nomeDoPedido(s.carro), operacao: s.operacao, marca: s.carro.marca, concelho: conta.morada.concelho.nome, prazo: s.prazo };
  for (const { loja, contas } of await quemAvisar(t, s.id, lojas, funcoesCom('solicitacoes:gerir'), DIAS_ENTRE_EMAILS))
    for (const email of [true, false]) {
      const para = contas.filter(c => c.email === email).map(c => c.id);
      if (para.length) await avisar({ tipo: 'solicitacao-nova', para, loja, email, dados });
    }
  return lojas.length;
}

export async function pedir(ctx: Ctx, conta: Conta, { consulta, zonas }: NovaSolicitacao): Promise<Solicitacao> {
  const { db } = ctx, c = await minhaConsulta(db, conta, consulta), pedido = carroPedido(c);
  if (!podePedir(ctx, conta)) throw fechado();
  if (await lerPartilha(db, conta.id) === 'nunca') throw new ErroApi(403, 'SEM_PERMISSAO', 'Os pedidos a stands estão desligados nas suas preferências.');
  if (!pedido) throw invalido('Para pedir propostas, indique numa compra ou venda o que pretende e quando.');
  // Fora da transação: pode ter de esperar pela fonte dos códigos postais.
  const local = await localDaConta(db, ctx.moradas, conta.morada);
  return comAvisos(ctx, { email: true }, async (t, avisar) => {
    const hoje = await trancarSolicitacoes(t, conta.id), { marca, modelo } = pedido.carro;
    if (await porEncerrar(t, conta.id, { marca, modelo, operacao: pedido.operacao })) throw new ErroApi(409, 'SOLICITACAO_ABERTA', 'Já tem uma solicitação para este veículo. Encerre-a para fazer outra.');
    if (hoje >= SOLICITACOES_POR_DIA) throw new ErroApi(409, 'LIMITE_ATINGIDO', `Pode fazer até ${SOLICITACOES_POR_DIA} solicitações por dia. Tente amanhã.`);
    const id = await gravarSolicitacao(t, { conta: conta.id, consulta, zonas, local, ...pedido });
    const stands = await entregarEAvisar(t, avisar, conta, (await obterSolicitacao(t, conta.id, id))!);
    await avisar({ tipo: 'solicitacao-enviada', para: [conta.id], dados: { solicitacao: id, carro: nomeDoPedido(pedido.carro), operacao: pedido.operacao, stands, zonas } });
    return (await obterSolicitacao(t, conta.id, id))!;
  });
}

export async function minhas(db: Db, conta: string, f: FiltroSolicitacoes & Fatia): Promise<{ solicitacoes: Solicitacao[]; meta: MetaPagina & Record<string, unknown> }> {
  const { linhas, total } = await listarSolicitacoes(db, conta, f);
  return { solicitacoes: linhas, meta: metaDaPagina(total, f) };
}

/** Quem trata do pedido na loja. Se já não tiver acesso, quem gere os pedidos. */
export async function quemAvisarNaLoja(t: Db, loja: string, responsavel: string | null): Promise<string[]> {
  const com = await pessoasCom(t, loja, funcoesCom('solicitacoes:atender')), quem = com.filter(p => p.id === responsavel);
  return (quem.length ? quem : com.filter(p => pode(p.tipo, 'solicitacoes:gerir'))).map(p => p.id);
}
/** Quem a estava a tratar fica a saber. */
async function avisarEncerrada(t: Db, avisar: Avisar, s: Solicitacao) {
  for (const { loja, responsavel } of await quemTrata(t, s.id)) {
    const para = await quemAvisarNaLoja(t, loja, responsavel);
    if (para.length) await avisar({ tipo: 'pedido-encerrado', para, loja, dados: { solicitacao: s.id, carro: nomeDoPedido(s.carro), operacao: s.operacao } });
  }
}

/** Pausar, retomar ou encerrar. Ao retomar, chega também aos stands que entraram entretanto. */
export async function mudar(ctx: Ctx, conta: Conta, id: string, para: EstadoSolicitacao): Promise<Solicitacao> {
  if (para === 'aberta' && !podePedir(ctx, conta)) throw fechado();
  const nova = await comAvisos(ctx, { email: para === 'aberta' }, async (t, avisar) => {
    const s = await obterSolicitacao(t, conta.id, id);
    if (!s) throw falta();
    if (s.estado === para) return s;
    if (!(MUDANCAS[s.estado] as readonly string[]).includes(para) || !await mudarEstado(t, conta.id, id, s.estado, para)) throw new ErroApi(409, 'SOLICITACAO_MUDOU', s.estado === 'encerrada' ? 'Esta solicitação já foi encerrada.' : 'A solicitação mudou entretanto. Atualize a página.');
    if (para === 'aberta') await entregarEAvisar(t, avisar, conta, s);
    if (para === 'encerrada') { await avisarEncerrada(t, avisar, s); await tirarNomeDosAvisos(t, id); }
    return (await obterSolicitacao(t, conta.id, id))!;
  });
  // As conversas com os stands passam a ser só de leitura.
  if (para === 'encerrada') ctx.avisos.enviar(await pessoasNasConversas(ctx.db, id), { tipo: 'conversas' });
  return nova;
}
/** "Ainda tenho interesse." */
export async function manter(db: Db, conta: string, id: string): Promise<Solicitacao> {
  if (!await confirmarInteresse(db, conta, id)) throw falta();
  return (await obterSolicitacao(db, conta, id))!;
}

/** Quem tem pedidos por encerrar fecha-os antes de passar a profissional. */
export async function exigirSemPedidos(db: Db, conta: string) {
  if (await temPorEncerrar(db, conta)) throw new ErroApi(409, 'SOLICITACAO_ABERTA', 'Tem solicitações a stands por encerrar. Encerre-as antes de mudar o tipo de conta.');
}
/** Uma consulta com um pedido a decorrer não se cancela nem passa a "só saber o valor": os stands ficavam com um pedido sem origem. */
export async function exigirSemPedido(db: Db, conta: string, consulta: string) {
  if (await porEncerrar(db, conta, { consulta })) throw new ErroApi(409, 'SOLICITACAO_ABERTA', 'Esta consulta tem uma solicitação a stands. Encerre-a primeiro.');
}

/** Uma vez por dia: pergunta a quem pediu há muito tempo se ainda tem interesse. */
export async function perguntarInteresse(ctx: ContextoAvisos) {
  try {
    await comAvisos(ctx, { email: true }, async (t, avisar) => {
      for (const s of await marcarPerguntadas(t, DIAS_PARA_PERGUNTAR)) await avisar({ tipo: 'solicitacao-pergunta', para: [s.conta], email: true, dados: { solicitacao: s.id, carro: nomeDoPedido(s.carro), operacao: s.operacao, dias: DIAS_PARA_PERGUNTAR } });
    });
  } catch (e: any) { console.error('Falha ao perguntar pelas solicitações:', e?.code ?? e?.message); }
}
