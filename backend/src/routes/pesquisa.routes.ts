import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { pesquisaSchema, sugestoesSchema } from '../schemas/mercado.schema.ts';
import { pesquisar, sugerir } from '../services/pesquisa.service.ts';
import type { Db } from '../types/db.types.ts';

export const pesquisaRoutes = (db: Db) => Router()
  .get('/sugestoes', async (req, res) => responder(res, await sugerir(db, validar(sugestoesSchema, req, 'query').q)))
  .post('/', async (req, res) => responder(res, await pesquisar(db, validar(pesquisaSchema, req, 'body').texto)));
