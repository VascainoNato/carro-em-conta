import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { ativasSchema, linkIdSchema, linksSchema, partilhaSchema } from '../schemas/partilha.schema.ts';
import { linksAtivos, listarLinks, registarLink, revogarLink } from '../services/partilha.service.ts';
import type { Db } from '../types/db.types.ts';

/** Os links que cada um criou. */
export const partilhaRoutes = (db: Db) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('consultas:proprias'))
  .get('/', async (req, res) => {
    const { links, meta } = await listarLinks(db, contaDe(res).id, validar(linksSchema, req, 'query'));
    responder(res, links, meta);
  })
  .post('/', async (req, res) => responder(res, await registarLink(db, contaDe(res), validar(partilhaSchema, req, 'body'))))
  .delete('/:id', async (req, res) => responder(res, await revogarLink(db, contaDe(res).id, validar(linkIdSchema, req, 'params').id)));

/** Para o servidor do site saber que links ainda abrem. Vai no corpo, porque o caminho fica no registo e o código abre o resultado. */
export const linkRoutes = (db: Db) => Router()
  .use(semCache)
  .post('/ativas', async (req, res) => {
    const { ativos, suspensos } = await linksAtivos(db, validar(ativasSchema, req, 'body').codigos);
    return responder(res, ativos, { suspensos });
  });
