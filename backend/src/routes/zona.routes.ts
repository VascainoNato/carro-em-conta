import { Router, type Request, type Response } from 'express';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { avisoIdSchema, avisoSchema, zonaSchema } from '../schemas/zona.schema.ts';
import { abrirAviso, avisosDe, criarAviso, eliminarAviso, mercadoDaZona } from '../services/zona.service.ts';
import type { ContextoEmails } from '../services/confirmacao.service.ts';

const idDe = (req: Request) => validar(avisoIdSchema, req, 'params').id, minha = (res: Response) => contaDe(res).id;
const quem = (res: Response) => ({ conta: minha(res), loja: contaDe(res).loja?.id ?? null });

/** O mercado numa zona, para um particular e para quem gere uma loja. Os avisos são de cada pessoa. */
export const zonaRoutes = (ctx: ContextoEmails) => {
  const { db } = ctx;
  return Router()
    .use(semCache, exigirSessao(db), exigirPermissao('mercado:ver'))
    .get('/', async (req, res) => responder(res, await mercadoDaZona(db, quem(res), validar(zonaSchema, req, 'query'))))
    .get('/avisos', async (_req, res) => responder(res, await avisosDe(db, minha(res))))
    .post('/avisos', limitarConta(30, 60), async (req, res) => responder(res, await criarAviso(ctx, quem(res), validar(avisoSchema, req, 'body'))))
    .get('/avisos/:id', async (req, res) => responder(res, await abrirAviso(db, minha(res), idDe(req))))
    .delete('/avisos/:id', async (req, res) => responder(res, await eliminarAviso(db, minha(res), idDe(req))));
};
