import { Router } from 'express';
import { CONVITES_POR_IP, PEDIDOS_CODIGO_POR_IP } from '../config/conta.ts';
import { limitarIp } from '../middlewares/limitarIp.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lojaDe, porCookie, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { aceitarSchema, acessoSchema, colaboradorIdSchema, consultasLojaSchema, conviteIdSchema, conviteSchema, tokenSchema } from '../schemas/loja.schema.ts';
import { aceitar, cancelar, consultasDaLoja, convidar, darAcesso, equipa, verConvite } from '../services/loja.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

/** A equipa de uma loja. A loja é sempre a da sessão: nunca vem no pedido. */
export function lojaRoutes(ctx: ContextoContas) {
  const { db } = ctx, gerir = exigirPermissao('colaboradores:gerir');
  return Router()
    .use(semCache, exigirSessao(db))
    .get('/colaboradores', gerir, async (_req, res) => responder(res, await equipa(db, lojaDe(res))))
    .put('/colaboradores/:id/acesso', gerir, async (req, res) => responder(res, await darAcesso(ctx, lojaDe(res), validar(colaboradorIdSchema, req, 'params').id, validar(acessoSchema, req, 'body').ativo)))
    .post('/convites', gerir, async (req, res) => responder(res, await convidar(ctx, contaDe(res), validar(conviteSchema, req, 'body').email)))
    .delete('/convites/:id', gerir, async (req, res) => responder(res, await cancelar(db, lojaDe(res), validar(conviteIdSchema, req, 'params').id)))
    .get('/consultas', exigirPermissao('consultas:loja'), async (req, res) => {
      const { consultas, meta } = await consultasDaLoja(db, lojaDe(res), validar(consultasLojaSchema, req, 'query'));
      responder(res, consultas, meta);
    });
}

/** Quem abre o link ainda não tem conta: vale o token. Vai no corpo, porque o caminho fica no registo. */
export const conviteRoutes = (ctx: ContextoContas) => Router()
  .use(semCache)
  .post('/ver', limitarIp(CONVITES_POR_IP, ctx.proxyIndicaIp), async (req, res) => responder(res, await verConvite(ctx.db, validar(tokenSchema, req, 'body').token)))
  .post('/aceitar', limitarIp(PEDIDOS_CODIGO_POR_IP, ctx.proxyIndicaIp), async (req, res) => {
    const { token, conta } = await aceitar(ctx, validar(aceitarSchema, req, 'body'));
    porCookie(res, token, ctx.cookieSeguro);
    responder(res, conta);
  });
