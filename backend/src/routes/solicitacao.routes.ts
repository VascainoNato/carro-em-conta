import { Router, type Request, type Response } from 'express';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { alcanceSchema, estadoSolicitacaoSchema, listaSolicitacoesSchema, novaSolicitacaoSchema, opcoesSolicitacaoSchema, quadroPedidosSchema, respostaClienteSchema, solicitacaoIdSchema } from '../schemas/solicitacao.schema.ts';
import { alcance, manter, minhas, mudar, opcoes, pedir } from '../services/solicitacao.service.ts';
import { quadroDePedidos, responderAoStand } from '../services/resposta.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const idDe = (req: Request) => validar(solicitacaoIdSchema, req, 'params').id, minha = (res: Response) => contaDe(res).id;

/** Os pedidos de um particular aos stands. Cada pessoa só vê e só muda os seus. */
export const solicitacaoRoutes = (ctx: ContextoContas, db = ctx.db) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('solicitacoes:fazer'))
  .get('/', async (req, res) => {
    const { solicitacoes, meta } = await minhas(db, minha(res), validar(listaSolicitacoesSchema, req, 'query'));
    responder(res, solicitacoes, meta);
  })
  .get('/quadro', async (req, res) => responder(res, await quadroDePedidos(db, minha(res), validar(quadroPedidosSchema, req, 'query'))))
  .get('/opcoes', async (req, res) => responder(res, await opcoes(ctx, contaDe(res), validar(opcoesSolicitacaoSchema, req, 'query').consulta)))
  .get('/alcance', async (req, res) => responder(res, await alcance(db, validar(alcanceSchema, req, 'query').zonas)))
  .post('/', limitarConta(20, 3600), async (req, res) => responder(res, await pedir(ctx, contaDe(res), validar(novaSolicitacaoSchema, req, 'body'))))
  .patch('/:id', limitarConta(60, 3600), async (req, res) => responder(res, await mudar(ctx, contaDe(res), idDe(req), validar(estadoSolicitacaoSchema, req, 'body').estado)))
  .post('/:id/respostas', limitarConta(60, 3600), async (req, res) => responder(res, await responderAoStand(ctx, contaDe(res), { solicitacao: idDe(req), ...validar(respostaClienteSchema, req, 'body') })))
  .post('/:id/manter', async (req, res) => responder(res, await manter(db, minha(res), idDe(req))));
