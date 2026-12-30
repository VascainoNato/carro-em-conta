import { Router } from 'express';
import { ANUNCIOS_POR_IP } from '../config/conta.ts';
import { limitarIp } from '../middlewares/limitarIp.ts';
import { responder } from '../middlewares/resposta.ts';
import { lerToken, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { lerAnuncioSchema } from '../schemas/anuncioColado.schema.ts';
import { lerAnuncio } from '../services/anuncioColado.service.ts';
import { lerSessao } from '../services/sessao.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

/** Sem sessão também se lê o anúncio, para preencher o formulário. A história dele e o resultado são só para quem a tem. */
export const anuncioColadoRoutes = (ctx: Pick<ContextoContas, 'db' | 'proxyIndicaIp'>) => Router()
  .use(semCache)
  .post('/ler', limitarIp(ANUNCIOS_POR_IP, ctx.proxyIndicaIp), async (req, res) => {
    const pedido = validar(lerAnuncioSchema, req, 'body'), token = lerToken(req);
    responder(res, await lerAnuncio(ctx.db, pedido, Boolean(token && await lerSessao(ctx.db, token))));
  });
