import { Router, type Request } from 'express';
import { PROPOSTAS_POR_HORA } from '../config/propostas.ts';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { acaoSchema, contasSchema, processoIdSchema, quadroSchema, verPrecoSchema } from '../schemas/processo.schema.ts';
import { codigoSchema, propostaIdSchema, propostaSchema } from '../schemas/proposta.schema.ts';
import { agir, coluna, detalhe, experimentar, verPreco } from '../services/processo.service.ts';
import { abrirProposta, criarProposta, pararProposta, propostas } from '../services/proposta.service.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const idDe = (req: Request) => validar(processoIdSchema, req, 'params').id;

/** O quadro da loja. O id é o da consulta. O que cada pessoa pode mudar está em config/processos.ts. */
export const processoRoutes = (ctx: ContextoContas, db = ctx.db) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('processos:usar'))
  .get('/', async (req, res) => {
    const { cartoes, meta } = await coluna(db, contaDe(res), validar(quadroSchema, req, 'query'));
    responder(res, cartoes, meta);
  })
  .get('/:id', async (req, res) => responder(res, await detalhe(db, contaDe(res), idDe(req))))
  .post('/:id/contas', async (req, res) => responder(res, await experimentar(db, contaDe(res), idDe(req), validar(contasSchema, req, 'body'))))
  .post('/:id/preco', async (req, res) => responder(res, await verPreco(db, contaDe(res), idDe(req), validar(verPrecoSchema, req, 'body'))))
  .post('/:id/acoes', async (req, res) => responder(res, await agir(ctx, contaDe(res), idDe(req), validar(acaoSchema, req, 'body'))))
  .get('/:id/propostas', async (req, res) => responder(res, await propostas(db, contaDe(res), idDe(req))))
  .post('/:id/propostas', limitarConta(PROPOSTAS_POR_HORA, 3600), async (req, res) => responder(res, await criarProposta(ctx, contaDe(res), idDe(req), validar(propostaSchema, req, 'body'))))
  .delete('/:id/propostas/:proposta', async (req, res) => {
    const { id, proposta } = validar(propostaIdSchema, req, 'params');
    responder(res, await pararProposta(db, contaDe(res), id, proposta));
  });

/** A proposta, para o cliente que recebeu o link. O código vai no corpo, porque o caminho fica no registo. */
export const propostaRoutes = (db: Db) => Router()
  .use(semCache)
  .post('/ler', async (req, res) => responder(res, await abrirProposta(db, validar(codigoSchema, req, 'body').codigo)));
