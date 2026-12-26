import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lerToken, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { consultaIdSchema, consultaSchema } from '../schemas/consulta.schema.ts';
import { abrir, apagar, guardar, listar, partilhar } from '../services/consulta.service.ts';
import type { Envios } from '../services/envio.service.ts';
import type { Db } from '../types/db.types.ts';

/** O histórico de consultas de quem tem sessão. Cada um só apaga o seu; o lojista abre também o da loja. */
export const consultaRoutes = (db: Db, envios: Envios) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('consultas:proprias'))
  .get('/', async (_req, res) => responder(res, await listar(db, contaDe(res).id)))
  .get('/:id', async (req, res) => responder(res, await abrir(db, contaDe(res), validar(consultaIdSchema, req, 'params').id)))
  .post('/', async (req, res) => {
    const c = await guardar(db, contaDe(res), validar(consultaSchema, req, 'body'));
    envios.pedir(c, contaDe(res), lerToken(req)!); // Há sempre sessão: exigirSessao já a leu.
    return responder(res, c);
  })
  .post('/:id/partilha', async (req, res) => responder(res, await partilhar(db, contaDe(res).id, validar(consultaIdSchema, req, 'params').id)))
  .delete('/', async (_req, res) => responder(res, await apagar(db, contaDe(res).id)))
  .delete('/:id', async (req, res) => responder(res, await apagar(db, contaDe(res).id, validar(consultaIdSchema, req, 'params').id)));
