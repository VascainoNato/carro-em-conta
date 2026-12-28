import { Router } from 'express';
import { responderPublico } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { filtroSchema, veiculosSchema } from '../schemas/mercado.schema.ts';
import { evolucao, mercado, veiculos } from '../services/mercado.service.ts';
import type { Db } from '../types/db.types.ts';

export const mercadoRoutes = (db: Db) => Router()
  .get('/', async (req, res) => {
    const { resumo, meta } = await mercado(db, validar(filtroSchema, req, 'query'));
    responderPublico(res, resumo, { ...meta });
  })
  .get('/evolucao', async (req, res) => responderPublico(res, await evolucao(db, validar(filtroSchema, req, 'query'))))
  .get('/veiculos', async (req, res) => {
    const { pagina, porPagina, concelho, ...filtro } = validar(veiculosSchema, req, 'query');
    responderPublico(res, await veiculos(db, filtro, pagina, porPagina, concelho));
  });
