import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { lidasSchema, limparSchema, notificacaoIdSchema } from '../schemas/notificacao.schema.ts';
import { eliminar, eliminarAte, lerAte, noSino } from '../services/notificacao.service.ts';
import type { Db } from '../types/db.types.ts';

/** O sino. Cada conta só vê os seus avisos, qualquer que seja a função. */
export const notificacaoRoutes = (db: Db) => Router()
  .use(semCache, exigirSessao(db))
  .get('/', async (_req, res) => {
    const { notificacoes, porLer } = await noSino(db, contaDe(res).id);
    responder(res, notificacoes, { porLer });
  })
  .put('/lidas', async (req, res) => responder(res, await lerAte(db, contaDe(res).id, validar(lidasSchema, req, 'body').ate)))
  .delete('/', async (req, res) => responder(res, await eliminarAte(db, contaDe(res).id, validar(limparSchema, req, 'query').ate)))
  .delete('/:id', async (req, res) => responder(res, await eliminar(db, contaDe(res).id, validar(notificacaoIdSchema, req, 'params').id)));
