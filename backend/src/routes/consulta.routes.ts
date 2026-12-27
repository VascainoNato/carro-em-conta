import { Router, type Request } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lerToken, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { acessoSchema, consultaIdSchema, consultaSchema, listaSchema, nomeSchema, numeroSchema } from '../schemas/consulta.schema.ts';
import { abrir, acessos, cancelar, guardar, listar, partilhar, procurarNumero, reativar, renomear, retirarAcesso } from '../services/consulta.service.ts';
import type { Envios } from '../services/envio.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const idDe = (req: Request) => validar(consultaIdSchema, req, 'params').id;

/** O histórico de consultas de quem tem sessão. Cada um só gere as suas; o lojista abre também as da loja. */
export const consultaRoutes = (ctx: ContextoContas, envios: Envios, db = ctx.db) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('consultas:proprias'))
  .get('/', async (req, res) => responder(res, await listar(db, contaDe(res).id, validar(listaSchema, req, 'query').estado)))
  .get('/numero/:numero', async (req, res) => responder(res, await procurarNumero(db, contaDe(res), validar(numeroSchema, req, 'params').numero)))
  .get('/:id', async (req, res) => responder(res, await abrir(db, contaDe(res), idDe(req))))
  .post('/', async (req, res) => {
    const c = await guardar(db, contaDe(res), validar(consultaSchema, req, 'body'));
    envios.pedir(c, contaDe(res), lerToken(req)!); // Há sempre sessão: exigirSessao já a leu.
    return responder(res, c);
  })
  .post('/:id/partilha', async (req, res) => responder(res, await partilhar(db, contaDe(res).id, idDe(req))))
  .patch('/:id', async (req, res) => responder(res, await renomear(ctx, contaDe(res).id, idDe(req), validar(nomeSchema, req, 'body').nome)))
  .post('/:id/reativar', async (req, res) => responder(res, await reativar(ctx, contaDe(res).id, idDe(req))))
  .get('/:id/acessos', async (req, res) => responder(res, await acessos(db, contaDe(res).id, idDe(req))))
  .delete('/:id/acessos/:conversa', async (req, res) => {
    const { id, conversa } = validar(acessoSchema, req, 'params');
    return responder(res, await retirarAcesso(ctx, contaDe(res).id, id, conversa));
  })
  .delete('/:id', async (req, res) => responder(res, await cancelar(ctx, contaDe(res).id, idDe(req))));
