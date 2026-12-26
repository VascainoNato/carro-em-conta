import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { consultaIdSchema, consultaSchema } from '../schemas/consulta.schema.ts';
import { abrir, apagar, guardar, listar } from '../services/consulta.service.ts';
import type { Db } from '../types/db.types.ts';

/** O histórico de consultas de quem tem sessão. Cada um só vê e apaga o seu. */
export const consultaRoutes = (db: Db) => Router()
  .use(semCache, exigirSessao(db))
  .get('/', async (_req, res) => responder(res, await listar(db, contaDe(res).id)))
  .get('/:id', async (req, res) => responder(res, await abrir(db, contaDe(res).id, validar(consultaIdSchema, req, 'params').id)))
  .post('/', async (req, res) => responder(res, await guardar(db, contaDe(res).id, validar(consultaSchema, req, 'body'))))
  .delete('/', async (_req, res) => responder(res, await apagar(db, contaDe(res).id)))
  .delete('/:id', async (req, res) => responder(res, await apagar(db, contaDe(res).id, validar(consultaIdSchema, req, 'params').id)));
