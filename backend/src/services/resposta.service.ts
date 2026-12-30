import { COLUNA_DA_FASE, PEDIDOS_NO_QUADRO } from '../config/solicitacoes.ts';
import { nomeDoPedido } from '../hooks/garagem.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { mudarFase, voltarDeConfirmar } from '../models/atendimento.model.ts';
import { obterSolicitacao, solicitacoesDoQuadro } from '../models/solicitacao.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { COLUNAS_PEDIDOS, type CartaoPedido, type ColunaPedidos, type FiltroQuadroPedidos, type QuadroPedidos, type RespostaCliente, type Solicitacao } from '../types/solicitacao.types.ts';
import { avisarConversa, comecarConversa, type Mexida } from './conversaCliente.service.ts';
import { comAvisos } from './notificacao.service.ts';
import { quemAvisarNaLoja } from './solicitacao.service.ts';

const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este stand já não está a tratar do seu pedido.');
const PARA = { falar: 'conversa', recusar: 'recusada', confirmar: 'feito' } as const;

/** O que o particular responde a um stand. Falar não é aceitar o preço; só ele confirma que o negócio está feito. */
export async function responderAoStand(ctx: Pick<ContextoContas, 'db' | 'fila' | 'avisos'>, conta: Conta, { solicitacao, atendimento, resposta, mensagem }: { solicitacao: string; atendimento: string; resposta: RespostaCliente; mensagem: string | null }): Promise<Solicitacao> {
  const onde = { conta: conta.id, solicitacao, atendimento };
  const mexida = await comAvisos(ctx, { email: resposta === 'falar' }, async (t, avisar): Promise<Mexida | null> => {
    const antes = (await obterSolicitacao(t, conta.id, solicitacao))?.respostas.find(r => r.id === atendimento);
    if (!antes) throw falta();
    const s = resposta === 'ainda-nao' ? await voltarDeConfirmar(t, onde) : await mudarFase(t, onde, PARA[resposta]);
    if (!s) {
      // Dois cliques seguidos: a conversa já está aberta.
      if (resposta === 'falar' && antes.fase === 'conversa') return null;
      throw new ErroApi(409, 'PEDIDO_MUDOU', 'O stand mudou de fase entretanto. Veja como está agora.');
    }
    const m = resposta === 'falar' ? await comecarConversa(t, atendimento, { conta: conta.id, mensagem }) : null, conversa = m?.conversa ?? antes.conversa, para = await quemAvisarNaLoja(t, s.loja, s.responsavel);
    if (para.length) await avisar({ tipo: 'pedido-resposta', para, loja: s.loja, sobre: conta.id, email: resposta === 'falar', dados: { solicitacao, carro: nomeDoPedido(s.carro), operacao: s.operacao, resposta, conversa } });
    return m ?? (conversa ? { conversa, pessoas: [conta.id, ...para] } : null);
  });
  avisarConversa(ctx, mexida);
  return (await obterSolicitacao(ctx.db, conta.id, solicitacao))!;
}

/** Um cartão por stand que respondeu. Sem nenhum a tratar dele, o pedido espera por outros; encerrado, vai para os terminados. */
export function cartoesDe({ respostas, ...s }: Solicitacao): (CartaoPedido & { coluna: ColunaPedidos })[] {
  const encerrada = s.estado === 'encerrada', cartoes = respostas.map(r => ({ id: r.id, solicitacao: s, resposta: r, desde: encerrada && r.fase !== 'feito' ? s.mudouEm : r.desde, coluna: encerrada ? 'terminados' as const : COLUNA_DA_FASE[r.fase] }));
  if (cartoes.some(c => c.coluna !== 'terminados') || (encerrada && cartoes.length) || respostas.some(r => r.fase === 'feito')) return cartoes;
  return [...cartoes, { id: s.id, solicitacao: s, resposta: null, desde: s.mudouEm, coluna: encerrada ? 'terminados' : 'espera' }];
}
export async function quadroDePedidos(db: Db, conta: string, filtro: FiltroQuadroPedidos = {}): Promise<QuadroPedidos> {
  const todos = (await solicitacoesDoQuadro(db, conta, filtro, PEDIDOS_NO_QUADRO)).flatMap(cartoesDe).toSorted((a, b) => b.desde.localeCompare(a.desde));
  return { colunas: COLUNAS_PEDIDOS.map(id => ({ id, cartoes: todos.filter(c => c.coluna === id).map(({ id: cartao, solicitacao, resposta, desde }) => ({ id: cartao, solicitacao, resposta, desde })) })) };
}
