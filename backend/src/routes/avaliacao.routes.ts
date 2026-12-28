import { Router } from 'express';
import { responder, responderPublico } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { avaliacaoSchema } from '../schemas/avaliacao.schema.ts';
import { avaliar, catalogo } from '../services/avaliacao.service.ts';
import type { Db } from '../types/db.types.ts';

export const avaliacaoRoutes = (db: Db) =>
  Router().post('/', async (req, res) => responder(res, await avaliar(db, validar(avaliacaoSchema, req, 'body'))));
export const catalogoRoutes = (db: Db) =>
  Router().get('/', async (_req, res) => responderPublico(res, await catalogo(db)));
