import { RECUPERACAO_ESPERA, RECUPERACOES_POR_DIA } from '../config/conta.ts';
import { tratarConta } from '../hooks/conta.hook.ts';
import { emailAvisoRecuperacao, emailRecuperacao } from '../hooks/email.hook.ts';
import { compararRecuperacao } from '../hooks/recuperacao.hook.ts';
import { demasiadosPedidos, ErroApi } from '../middlewares/erroApi.ts';
import { contaPorEmail, contaPorId } from '../models/conta.model.ts';
import { segundosDeEspera } from '../models/limite.model.ts';
import { apagarRecuperacao, inserirRecuperacao } from '../models/recuperacao.model.ts';
import type { PedidoRecuperacao } from '../types/recuperacao.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const LIMITES = [{ quantos: 1, segundos: RECUPERACAO_ESPERA }, { quantos: RECUPERACOES_POR_DIA, segundos: 86_400 }];

/** O erro pode trazer emails, por isso só se regista o código dele. */
const registarFalha = (o: string, e: any) => console.error(`Falha ao enviar ${o}:`, e?.code ?? 'desconhecida', e?.responseCode ?? '');

/**
 * Entrega o pedido a uma pessoa, que decide. Nunca muda o email da conta.
 * A resposta é igual com ou sem conta. O pedido só fica no email: no banco guarda-se um dia o endereço, para o limite.
 */
export async function pedirRecuperacao({ db, correio, recuperacaoPara }: ContextoContas, p: PedidoRecuperacao): Promise<null> {
  const pedidoId = await inserirRecuperacao(db, p.emailConta, RECUPERACOES_POR_DIA);
  if (!pedidoId) throw demasiadosPedidos('Já recebemos um pedido para esta conta.', await segundosDeEspera(db, 'recuperacao', p.emailConta, LIMITES) || 1);
  try {
    const [id, novo] = await Promise.all([contaPorEmail(db, p.emailConta), contaPorEmail(db, p.emailNovo)]);
    const conta = id ? tratarConta(await contaPorId(db, id)) : null;
    await correio.enviar({ para: recuperacaoPara, responderPara: p.emailNovo, ...emailRecuperacao(p, compararRecuperacao(p, conta, new Date()), { existe: conta !== null, novoTemConta: novo !== undefined }) });
    // Não espera por este envio: a demora denunciava quem tem conta.
    if (conta) correio.enviar({ para: conta.email, ...emailAvisoRecuperacao() }).catch(e => registarFalha('o aviso de recuperação', e));
    return null;
  } catch (e) {
    registarFalha('o pedido de recuperação', e);
    await apagarRecuperacao(db, pedidoId); // Um pedido que não seguiu não conta para o limite.
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', 'Não foi possível enviar o pedido. Tente mais tarde.');
  }
}
