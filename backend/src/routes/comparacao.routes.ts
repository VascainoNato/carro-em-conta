import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { comparacaoSchema } from '../schemas/mercado.schema.ts';
import { comparar } from '../services/mercado.service.ts';
import type { Db } from '../types/db.types.ts';

export const comparacaoRoutes = (db: Db) =>
  Router().post('/', async (req, res) => responder(res, await comparar(db, validar(comparacaoSchema, req, 'body').modelos)));
