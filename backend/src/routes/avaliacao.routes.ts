import { Router } from 'express';
import { responder, responderPublico } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { avaliacaoSchema } from '../schemas/avaliacao.schema.ts';
import { avaliarAnuncio } from '../services/anuncioColado.service.ts';
import { avaliar, catalogo } from '../services/avaliacao.service.ts';
import type { Db } from '../types/db.types.ts';

export const avaliacaoRoutes = (db: Db) =>
  Router().post('/', async (req, res) => {
    const { anuncio, ...entrada } = validar(avaliacaoSchema, req, 'body');
    responder(res, await (anuncio ? avaliarAnuncio(db, entrada, anuncio) : avaliar(db, entrada)));
  });
export const catalogoRoutes = (db: Db) =>
  Router().get('/', async (_req, res) => responderPublico(res, await catalogo(db)));
