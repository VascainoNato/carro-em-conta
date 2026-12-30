import { Router } from 'express';
import { CONVITES_POR_IP, PEDIDOS_CODIGO_POR_IP } from '../config/conta.ts';
import { limitarIp } from '../middlewares/limitarIp.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lojaDe, porCookie, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { aceitarSchema, acessoSchema, colaboradorIdSchema, consultasLojaSchema, conviteIdSchema, conviteSchema, desempenhoSchema, funcaoSchema, limiteSchema, tokenSchema } from '../schemas/loja.schema.ts';
import { distritosLojaSchema, estadoAtendimentoSchema, mapaPedidosSchema, pedidosLojaSchema, responsavelSchema, solicitacaoIdSchema, usarSimulacaoSchema } from '../schemas/solicitacao.schema.ts';
import { quadroLojaSchema } from '../schemas/quadro.schema.ts';
import { editarQuadro, verQuadro } from '../services/quadro.service.ts';
import { aceitar as aceitarPedido, atribuir, desistir, escolherDistritos, mapa, pedidosDaLoja, porAvaliar, responderAoPedido, umPedido, usarSimulacao } from '../services/atendimento.service.ts';
import { desempenho } from '../services/desempenho.service.ts';
import { aceitar, cancelar, consultasDaLoja, convidar, darAcesso, darFuncao, darLimite, equipa, verConvite } from '../services/loja.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

/** A equipa de uma loja. A loja é sempre a da sessão: nunca vem no pedido. */
export function lojaRoutes(ctx: ContextoContas) {
  const { db } = ctx, gerir = exigirPermissao('colaboradores:gerir'), pedidos = exigirPermissao('solicitacoes:gerir'), atender = exigirPermissao('solicitacoes:atender');
  return Router()
    .use(semCache, exigirSessao(db))
    .get('/colaboradores', gerir, async (_req, res) => responder(res, await equipa(db, lojaDe(res))))
    .put('/colaboradores/:id/acesso', gerir, async (req, res) => responder(res, await darAcesso(ctx, contaDe(res), validar(colaboradorIdSchema, req, 'params').id, validar(acessoSchema, req, 'body').ativo)))
    .put('/colaboradores/:id/funcao', exigirPermissao('colaboradores:funcoes'), async (req, res) => responder(res, await darFuncao(ctx, contaDe(res), validar(colaboradorIdSchema, req, 'params').id, validar(funcaoSchema, req, 'body').funcao)))
    .put('/colaboradores/:id/limite', gerir, async (req, res) => responder(res, await darLimite(db, contaDe(res), validar(colaboradorIdSchema, req, 'params').id, validar(limiteSchema, req, 'body').limite)))
    .post('/convites', gerir, async (req, res) => responder(res, await convidar(ctx, contaDe(res), validar(conviteSchema, req, 'body'))))
    .delete('/convites/:id', gerir, async (req, res) => responder(res, await cancelar(db, contaDe(res), validar(conviteIdSchema, req, 'params').id)))
    .get('/quadro', exigirPermissao('processos:usar'), async (_req, res) => responder(res, await verQuadro(db, lojaDe(res))))
    .put('/quadro', exigirPermissao('quadro:editar'), async (req, res) => responder(res, await editarQuadro(ctx, contaDe(res), validar(quadroLojaSchema, req, 'body'))))
    .get('/desempenho', exigirPermissao('consultas:loja'), async (req, res) => responder(res, await desempenho(db, lojaDe(res), validar(desempenhoSchema, req, 'query'))))
    .get('/solicitacoes', pedidos, async (req, res) => {
      const { pedidos: linhas, meta } = await pedidosDaLoja(db, lojaDe(res), validar(pedidosLojaSchema, req, 'query'));
      responder(res, linhas, meta);
    })
    .get('/solicitacoes/mapa', pedidos, async (req, res) => responder(res, await mapa(db, lojaDe(res), validar(mapaPedidosSchema, req, 'query'))))
    .put('/solicitacoes/distritos', pedidos, async (req, res) => responder(res, await escolherDistritos(db, lojaDe(res), validar(distritosLojaSchema, req, 'body').zonas)))
    .get('/solicitacoes/por-avaliar', atender, async (_req, res) => responder(res, await porAvaliar(db, contaDe(res))))
    .get('/solicitacoes/:id', atender, async (req, res) => responder(res, await umPedido(db, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id)))
    .patch('/solicitacoes/:id', pedidos, async (req, res) => responder(res, await responderAoPedido(db, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id, validar(estadoAtendimentoSchema, req, 'body').estado)))
    .post('/solicitacoes/:id/aceitar', pedidos, async (req, res) => responder(res, await aceitarPedido(ctx, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id, validar(responsavelSchema, req, 'body').responsavel)))
    .put('/solicitacoes/:id/responsavel', pedidos, async (req, res) => responder(res, await atribuir(ctx, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id, validar(responsavelSchema, req, 'body').responsavel)))
    .post('/solicitacoes/:id/consulta', atender, async (req, res) => responder(res, await usarSimulacao(ctx, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id, validar(usarSimulacaoSchema, req, 'body').consulta)))
    .post('/solicitacoes/:id/desistir', atender, async (req, res) => responder(res, await desistir(ctx, contaDe(res), validar(solicitacaoIdSchema, req, 'params').id)))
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
