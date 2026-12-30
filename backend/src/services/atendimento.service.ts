import { emTransacao } from '../config/bd.ts';
import { funcoesCom, pode } from '../config/permissoes.ts';
import { A_TRATAR, DIAS_DE_ESPERA, FASE_DO_QUADRO, FASES_POR_EMAIL, PONTOS_NO_MAPA, ZONAS_DE_STANDS } from '../config/solicitacoes.ts';
import { nomeDoPedido } from '../hooks/garagem.hook.ts';
import { metaDaPagina } from '../hooks/pagina.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { aceitarPedido, entregarALoja, gravarDistritos, ligarConsulta, listarPedidos, deixarDeSimular, listarPorAvaliar, listarSimulacoes, mapaDosPedidos, marcarSimulacao, mudarAtendimento, mudarFase, mudarResponsavel, obterPedido, pedidoDaConsulta, respondeAPedido, trancarPedido, voltarDeConfirmar, type PedidoSeguido } from '../models/atendimento.model.ts';
import { pessoasCom } from '../models/loja.model.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Avisar } from '../types/notificacao.types.ts';
import type { Fatia, MetaPagina } from '../types/pagina.types.ts';
import type { EstadoNoQuadro } from '../types/processo.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { FaseAtendimento, FiltroPedidos, MapaPedidos, PedidoAberto, PedidoCliente } from '../types/solicitacao.types.ts';
import { acertarConversa, avisarConversa, propostaNaConversa, type Mexida } from './conversaCliente.service.ts';
import { comAvisos } from './notificacao.service.ts';

type Ctx = Pick<ContextoContas, 'db' | 'fila' | 'avisos' | 'partilhaStands'>;
const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este pedido já não está disponível.');
const gere = (conta: Conta) => pode(conta.tipo, 'solicitacoes:gerir');

/** O mapa e a lista dos pedidos de clientes de uma loja. Aqui só se sabe o primeiro nome. */
export async function mapa(db: Db, loja: string, f: FiltroPedidos): Promise<MapaPedidos> {
  await entregarALoja(db, loja);
  return { ...await mapaDosPedidos(db, loja, f, PONTOS_NO_MAPA), zonas: ZONAS_DE_STANDS, espera: DIAS_DE_ESPERA };
}
export async function pedidosDaLoja(db: Db, loja: string, f: FiltroPedidos & Fatia): Promise<{ pedidos: PedidoCliente[]; meta: MetaPagina & Record<string, unknown> }> {
  await entregarALoja(db, loja);
  const { linhas, total } = await listarPedidos(db, loja, f);
  return { pedidos: linhas, meta: metaDaPagina(total, f) };
}
/** Encerrado, pausado, de outra zona, de outra loja ou dado a outra pessoa: a resposta é a mesma. */
export async function umPedido(db: Db, conta: Conta, id: string): Promise<PedidoAberto> {
  const p = await obterPedido(db, conta.loja!.id, id);
  if (!p || (!gere(conta) && p.atendimento?.responsavel?.id !== conta.id)) throw falta();
  return { ...p, simulacoes: await listarSimulacoes(db, conta.loja!.id, id, conta.id) };
}
/** Os aceites que ainda esperam pela consulta da loja: quem gere vê os de todos. */
export const porAvaliar = (db: Db, conta: Conta): Promise<PedidoCliente[]> => listarPorAvaliar(db, conta.loja!.id, gere(conta) ? null : conta.id);

/** "Não atender", e voltar atrás. A pessoa não é avisada. */
export async function responderAoPedido(db: Db, conta: Conta, id: string, estado: 'enviada' | 'ignorada'): Promise<PedidoAberto> {
  const loja = conta.loja!.id;
  await emTransacao(db, async t => { await trancarPedido(t, loja, id); if ((await umPedido(t, conta, id)).atendimento) throw jaAceite(); await mudarAtendimento(t, loja, id, estado); });
  return umPedido(db, conta, id);
}
export async function escolherDistritos(db: Db, loja: string, zonas: string[]): Promise<{ distritos: string[] }> {
  await emTransacao(db, async t => { await gravarDistritos(t, loja, zonas); await entregarALoja(t, loja); });
  return { distritos: zonas };
}

const jaAceite = () => new ErroApi(409, 'PEDIDO_MUDOU', 'Este pedido já foi aceite por alguém da sua loja.');
async function exigirPessoa(t: Db, loja: string, id: string) {
  if (!(await pessoasCom(t, loja, funcoesCom('solicitacoes:atender'))).some(p => p.id === id)) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'responsavel', mensagem: 'Escolha alguém da loja com acesso.' }]);
}
/** Quem vai tratar do pedido é avisado, a não ser que tenha sido a própria pessoa a escolhê-lo. */
async function avisarResponsavel(avisar: Avisar, conta: Conta, p: PedidoCliente, para: string) {
  if (para === conta.id) return;
  await avisar({ tipo: 'pedido-atribuido', para: [para], loja: conta.loja!.id, sobre: conta.id, email: true, dados: { solicitacao: p.id, carro: nomeDoPedido(p.carro), marca: p.carro.marca, operacao: p.operacao, concelho: p.concelho.nome, prazo: p.prazo } });
}
/** O particular só sabe o stand e a fase. "email" a false: já recebe outro sobre o mesmo. */
async function avisarFase(avisar: Avisar, s: PedidoSeguido, fase: FaseAtendimento, { codigo, email = true }: { codigo?: string; email?: boolean } = {}) {
  await avisar({ tipo: 'solicitacao-fase', para: [s.conta], loja: s.loja, email: email && FASES_POR_EMAIL.includes(fase), dados: { solicitacao: s.solicitacao, carro: nomeDoPedido(s.carro), operacao: s.operacao, fase, ...(codigo && { codigo }) } });
}

const exigirPartilha = (ctx: Ctx) => { if (!ctx.partilhaStands) throw new ErroApi(403, 'SEM_PERMISSAO', 'Ainda não é possível atender pedidos de clientes.'); };
async function ficarCom(t: Db, avisar: Avisar, conta: Conta, p: PedidoCliente, responsavel: string) {
  await exigirPessoa(t, conta.loja!.id, responsavel);
  await avisarFase(avisar, await aceitarPedido(t, conta.loja!.id, p.id, responsavel), 'aceite');
  await avisarResponsavel(avisar, conta, p, responsavel);
}
/** A loja fica com o pedido e passa a ver o contacto. Duas pessoas ao mesmo tempo: fica a primeira. */
export async function aceitar(ctx: Ctx, conta: Conta, id: string, responsavel: string): Promise<PedidoAberto> {
  exigirPartilha(ctx);
  await comAvisos(ctx, { email: true }, async (t, avisar) => {
    await trancarPedido(t, conta.loja!.id, id);
    const p = await umPedido(t, conta, id);
    if (p.atendimento) throw jaAceite();
    await ficarCom(t, avisar, conta, p, responsavel);
  });
  return umPedido(ctx.db, conta, id);
}
/** Passa o pedido a outra pessoa da loja. O particular não é avisado: para ele, trata o mesmo stand. */
export async function atribuir(ctx: Ctx, conta: Conta, id: string, responsavel: string): Promise<PedidoAberto> {
  const loja = conta.loja!.id;
  const mexida = await comAvisos(ctx, { email: true }, async (t, avisar) => {
    await trancarPedido(t, loja, id);
    const p = await umPedido(t, conta, id);
    if (!p.atendimento) throw falta();
    if (p.atendimento.responsavel?.id === responsavel) return null;
    await exigirPessoa(t, loja, responsavel);
    await mudarResponsavel(t, loja, id, responsavel);
    await avisarResponsavel(avisar, conta, p, responsavel);
    return p.atendimento.conversa ? acertarConversa(t, p.atendimento.conversa) : null;
  });
  avisarConversa(ctx, mexida);
  return umPedido(ctx.db, conta, id);
}
export async function desistir(ctx: Ctx, conta: Conta, id: string): Promise<null> {
  const mexida = await comAvisos(ctx, { email: false }, async (t, avisar) => {
    const conversa = (await umPedido(t, conta, id)).atendimento?.conversa;
    const s = await mudarFase(t, { loja: conta.loja!.id, solicitacao: id }, 'desistiu');
    if (!s) throw falta();
    await avisarFase(avisar, s, 'desistiu');
    return conversa ? acertarConversa(t, conversa) : null;
  });
  // A conversa passa a ser só de leitura.
  avisarConversa(ctx, mexida);
  return null;
}

/** Antes de aceitar, simula quem gere os pedidos. Depois, só quem o trata. */
const simula = (conta: Conta, p: PedidoCliente) => (p.estado === 'enviada' ? gere(conta) : A_TRATAR.includes(p.estado) && p.atendimento?.responsavel?.id === conta.id);
/** A consulta que se acabou de fazer fica como simulação do pedido: o cliente não sabe dela, e o pedido não muda de fase. Tem de ser do mesmo veículo e do outro lado do negócio. Se o cliente não escolheu o modelo, serve qualquer um da marca. */
export async function guardarSimulacao(t: Db, conta: Conta, id: string, c: Consulta) {
  if (!conta.loja) throw falta();
  await trancarPedido(t, conta.loja.id, id);
  const p = await obterPedido(t, conta.loja.id, id), igual = (a: string | null, b: string) => a?.toLowerCase() === b.toLowerCase();
  if (!p || !simula(conta, p)) throw falta();
  if (c.tipo !== 'avaliacao' || c.entrada.operacao === p.operacao || !igual(c.entrada.marca, p.carro.marca) || (p.carro.modelo !== null && !igual(c.entrada.modelo, p.carro.modelo))) throw new ErroApi(400, 'PEDIDO_INVALIDO', `O pedido do cliente é de outro veículo: ${nomeDoPedido(p.carro)}.`);
  await marcarSimulacao(t, conta.loja.id, id, c.id);
}
/** A loja decidiu responder com uma das suas simulações. Se o pedido ainda não estava aceite, fica com ele quem a fez. */
export async function usarSimulacao(ctx: Ctx, conta: Conta, id: string, consulta: string): Promise<PedidoAberto> {
  exigirPartilha(ctx);
  const loja = conta.loja!.id;
  await comAvisos(ctx, { email: true }, async (t, avisar) => {
    await trancarPedido(t, loja, id);
    const p = await umPedido(t, conta, id);
    // Carregar duas vezes não faz mal.
    if (p.atendimento?.consulta === consulta) return;
    if (!simula(conta, p)) throw p.atendimento ? jaAceite() : falta();
    if (!await deixarDeSimular(t, loja, id, conta.id, consulta)) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta simulação já não existe.');
    if (!p.atendimento) await ficarCom(t, avisar, conta, p, conta.id);
    await ligarConsulta(t, loja, id, consulta);
    await seguirFase(t, avisar, { consulta }, 'avaliar');
  });
  return umPedido(ctx.db, conta, id);
}
async function seguirFase(t: Db, avisar: Avisar, onde: { consulta: string }, fase: Exclude<FaseAtendimento, 'aceite'>, codigo?: string, jaTemEmail?: string | null) {
  const s = await mudarFase(t, onde, fase);
  if (s) await avisarFase(avisar, s, fase, { codigo, email: jaTemEmail?.toLowerCase() !== s.email.toLowerCase() });
}
/** A consulta mudou de sítio no quadro. Não faz nada se não responder a um pedido. */
export async function seguirQuadro(t: Db, avisar: Avisar, consulta: string, estado: EstadoNoQuadro) {
  const fase = FASE_DO_QUADRO[estado];
  // A loja tinha dado o negócio como feito, e voltou atrás antes de o particular responder.
  if (estado !== 'feito' && estado !== 'perdido') await voltarDeConfirmar(t, { consulta });
  if (fase) await seguirFase(t, avisar, { consulta }, fase);
}
/** "email" é para onde a proposta já segue em PDF: se for o do particular, não recebe dois. Se os dois já estiverem a falar, a proposta entra na conversa: devolve quem a vê. */
export async function seguirProposta(t: Db, avisar: Avisar, conta: Conta, consulta: string, { id, codigo, email, mensagem }: { id: string; codigo: string; email: string | null; mensagem: string | null }): Promise<Mexida | null> {
  const p = await pedidoDaConsulta(t, consulta);
  if (!p) return null;
  if (p.fase === 'recusada') throw new ErroApi(409, 'PEDIDO_MUDOU', 'O cliente respondeu que não tem interesse. Já não é possível enviar-lhe propostas.');
  if (p.fase !== 'conversa' && p.fase !== 'confirmar') { await seguirFase(t, avisar, { consulta }, 'proposta', codigo, email); return null; }
  await avisarFase(avisar, p, 'proposta', { codigo, email: email?.toLowerCase() !== p.email.toLowerCase() });
  return propostaNaConversa(t, p.atendimento, conta.id, id, mensagem);
}

/** A pessoa ficava à espera de uma consulta que já não existe. */
export async function exigirSemCliente(db: Db, consulta: string) {
  if (await respondeAPedido(db, consulta)) throw new ErroApi(409, 'PEDIDO_ACEITE', 'Esta consulta responde a um pedido de cliente. Deixe de tratar o pedido antes de a cancelar.');
}
