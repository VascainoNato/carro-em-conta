import { STOCK_NA_LISTA, STOCK_POR_DIA } from '../config/garagem.ts';
import { funcoesCom } from '../config/permissoes.ts';
import { lerFicheiroStock, limparNome } from '../hooks/anexo.hook.ts';
import { emailStock } from '../hooks/email.hook.ts';
import { demasiadosPedidos, ErroApi } from '../middlewares/erroApi.ts';
import { pessoasCom } from '../models/loja.model.ts';
import { apagarEnvio, envioComLoja, inserirEnvio, listarEnvios, mudarEstado } from '../models/stock.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { EnvioStock, EstadoStock } from '../types/garagem.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { comAvisos, type ContextoAvisos } from './notificacao.service.ts';

export const enviosDa = (db: Db, loja: string): Promise<EnvioStock[]> => listarEnvios(db, loja, STOCK_NA_LISTA);

/** O ficheiro segue logo por email para quem o trata e não se guarda em lado nenhum. Se o email falhar, o envio também não fica. */
export async function receberStock({ db, correio, stockPara }: ContextoContas, conta: Conta, nome: string, dados: Buffer): Promise<EnvioStock[]> {
  const formato = lerFicheiroStock(dados);
  if (!formato) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Este ficheiro não é aceite. Envie um Excel (.xlsx), um CSV ou um ZIP.');
  const loja = conta.loja!, limpo = limparNome(nome, formato.extensao), id = await inserirEnvio(db, { loja: loja.id, conta: conta.id, nome: limpo, tamanho: dados.length }, STOCK_POR_DIA);
  if (!id) throw demasiadosPedidos('A loja já enviou os ficheiros de hoje.', 86_400);
  try {
    await correio.enviar({ para: stockPara, responderPara: conta.email, ...emailStock({ id, loja: loja.nome, pessoa: conta.nome, email: conta.email, ficheiro: limpo }), anexos: [{ nome: limpo, tipo: formato.mime, dados }] });
  } catch (e: any) {
    console.error('Falha ao enviar o ficheiro do stock:', e?.code ?? 'desconhecida', e?.responseCode ?? '');
    await apagarEnvio(db, id);
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', 'Não foi possível enviar o ficheiro. Tente mais tarde.');
  }
  return enviosDa(db, loja.id);
}

/** Para quem trata dos ficheiros. A loja recebe um aviso, no site e por email. */
export async function marcarEnvio(ctx: ContextoAvisos, id: string, estado: Exclude<EstadoStock, 'recebido'>): Promise<EnvioStock> {
  return comAvisos(ctx, { email: true }, async (t, avisar) => {
    const e = await envioComLoja(t, id);
    if (!e) throw new Error('Este envio não existe.');
    if (await mudarEstado(t, id, estado)) await avisar({ tipo: 'stock-estado', dados: { ficheiro: e.nome, estado }, para: (await pessoasCom(t, e.loja, funcoesCom('stock:gerir'))).map(p => p.id), loja: e.loja, email: estado === 'concluido' });
    return { ...e, estado };
  });
}
