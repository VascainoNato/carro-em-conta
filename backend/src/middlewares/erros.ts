import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { RespostaErro } from '../types/api.types.ts';
import { ErroApi } from './erroApi.ts';

const SEM_LIGACAO = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', '57P01', '57P03']);

function traduzir(e: any): ErroApi {
  if (e instanceof ErroApi) return e;
  if (e?.type === 'entity.parse.failed') return new ErroApi(400, 'PEDIDO_INVALIDO', 'O pedido não é JSON válido.');
  if (e?.type === 'entity.too.large') return new ErroApi(413, 'PEDIDO_INVALIDO', 'O pedido é demasiado grande.');
  if (SEM_LIGACAO.has(e?.code) || /timeout exceeded when trying to connect|Connection terminated/.test(e?.message ?? ''))
    return new ErroApi(503, 'BANCO_INDISPONIVEL', 'A base de dados não está disponível.');
  return new ErroApi(500, 'ERRO_INTERNO', 'Ocorreu um erro. Tente novamente.');
}

export const naoEncontrado: RequestHandler = () => { throw new ErroApi(404, 'NAO_ENCONTRADO', 'Endereço não encontrado.'); };

/** O detalhe do erro fica no registo; para fora só sai uma mensagem segura. */
export const tratarErros: ErrorRequestHandler = (e, _req, res, next) => {
  if (res.headersSent) return next(e);
  const erro = traduzir(e);
  if (erro.estado >= 500) console.error(res.locals.pedidoId, e);
  const corpo: RespostaErro = { sucesso: false, erro: { codigo: erro.codigo, mensagem: erro.message, pedidoId: res.locals.pedidoId, ...(erro.campos && { campos: erro.campos }), ...erro.detalhe } };
  res.status(erro.estado).json(corpo);
};
