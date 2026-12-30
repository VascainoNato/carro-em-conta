import { Router } from 'express';
import { PENDENTES_POR_IP } from '../config/conta.ts';
import { limitarIp } from '../middlewares/limitarIp.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lerPendente, porPendente, semCache, tirarPendente } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { consultaSchema } from '../schemas/consulta.schema.ts';
import { abrirPendente, esperarConta } from '../services/pendente.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

/** A consulta de quem ainda não tem sessão: fica guardada, sem resultado, até criar conta ou entrar no mesmo browser. */
export const pendenteRoutes = (ctx: ContextoContas) => Router()
  .use(semCache)
  .post('/', limitarIp(PENDENTES_POR_IP, ctx.proxyIndicaIp), async (req, res) => {
    porPendente(res, await esperarConta(ctx.db, validar(consultaSchema, req, 'body'), lerPendente(req)), ctx.cookieSeguro);
    responder(res, null);
  })
  /** Null quando não há nenhuma à espera. */
  .post('/abrir', exigirSessao(ctx.db), exigirPermissao('consultas:proprias'), async (req, res) => {
    const token = lerPendente(req), c = token ? await abrirPendente(ctx, contaDe(res), token) : null;
    if (token) tirarPendente(res, ctx.cookieSeguro);
    responder(res, c);
  });
