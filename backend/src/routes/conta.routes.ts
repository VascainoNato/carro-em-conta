import { Router } from 'express';
import { DISPONIBILIDADE_POR_IP, MORADAS_POR_IP, PEDIDOS_CODIGO_POR_IP, RECUPERACOES_POR_IP, TENTATIVAS_ENTRAR_POR_IP } from '../config/conta.ts';
import { limitarIp } from '../middlewares/limitarIp.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lerToken, porCookie, semCache, tirarCookie } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { alterarContaSchema, apagarContaSchema, codigoPostalSchema, codigoSchema, contaSchema, disponibilidadeSchema, entrarComSenhaSchema, recuperacaoSchema, senhaSchema, sessaoSchema, tipoSchema } from '../schemas/conta.schema.ts';
import { alterar, apagar, concelhos, disponibilidade, mudarTipo, registar } from '../services/conta.service.ts';
import { pedirRecuperacao } from '../services/recuperacao.service.ts';
import { definirSenha, entrarComSenha } from '../services/senha.service.ts';
import { entrar, pedirCodigo, sair } from '../services/sessao.service.ts';
import { procurarCodigoPostal } from '../services/morada.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

/** Criar conta, entrar com palavra-passe ou com código, sair e gerir a própria conta. */
export function contaRoutes(ctx: ContextoContas) {
  const { db, cookieSeguro, proxyIndicaIp } = ctx;
  // Criar conta e entrar enviam ambos emails: partilham o mesmo limite.
  const limiteCodigos = limitarIp(PEDIDOS_CODIGO_POR_IP, proxyIndicaIp);
  // Códigos e palavras-passe gastam as mesmas tentativas.
  const limiteEntrar = limitarIp(TENTATIVAS_ENTRAR_POR_IP, proxyIndicaIp);
  const comSessao = exigirSessao(db);
  return Router()
    .get('/concelhos', async (_req, res) => responder(res, await concelhos(db)))
    // O código vai nos parâmetros porque o caminho fica no registo do servidor.
    .get('/codigos-postais', limitarIp(MORADAS_POR_IP, proxyIndicaIp), async (req, res) => responder(res, await procurarCodigoPostal(db, ctx.moradas, validar(codigoPostalSchema, req, 'query').codigo)))
    .use(['/contas', '/conta', '/sessoes'], semCache)
    .post('/contas', limiteCodigos, async (req, res) => responder(res, await registar(ctx, validar(contaSchema, req, 'body'))))
    .post('/contas/disponibilidade', limitarIp(DISPONIBILIDADE_POR_IP, proxyIndicaIp), async (req, res) => responder(res, await disponibilidade(db, validar(disponibilidadeSchema, req, 'body'))))
    .post('/contas/recuperacoes', limitarIp(RECUPERACOES_POR_IP, proxyIndicaIp), async (req, res) => responder(res, await pedirRecuperacao(ctx, validar(recuperacaoSchema, req, 'body'))))
    .post('/sessoes/codigos', limiteCodigos, async (req, res) => responder(res, await pedirCodigo(ctx, validar(codigoSchema, req, 'body').email)))
    .post('/sessoes', limiteEntrar, async (req, res) => {
      const { entradaId, codigo } = validar(sessaoSchema, req, 'body');
      const { token, conta } = await entrar(ctx, entradaId, codigo);
      porCookie(res, token, cookieSeguro);
      responder(res, conta);
    })
    .post('/sessoes/senha', limiteEntrar, async (req, res) => {
      const { email, senha } = validar(entrarComSenhaSchema, req, 'body');
      const { token, conta } = await entrarComSenha(ctx, email, senha);
      porCookie(res, token, cookieSeguro);
      responder(res, conta);
    })
    .delete('/sessoes/atual', async (req, res) => {
      const token = lerToken(req);
      if (token) await sair(ctx, token);
      tirarCookie(res, cookieSeguro);
      responder(res, null);
    })
    .get('/conta', comSessao, (_req, res) => responder(res, contaDe(res)))
    .patch('/conta', comSessao, exigirPermissao('conta:editar'), async (req, res) => responder(res, await alterar(db, contaDe(res).id, validar(alterarContaSchema, req, 'body'))))
    .put('/conta/senha', limiteEntrar, comSessao, async (req, res) => responder(res, await definirSenha(ctx, contaDe(res), lerToken(req)!, validar(senhaSchema, req, 'body'))))
    .put('/conta/tipo', comSessao, exigirPermissao('conta:tipo'), async (req, res) => responder(res, await mudarTipo(ctx, contaDe(res), validar(tipoSchema, req, 'body'))))
    .delete('/conta', comSessao, async (req, res) => {
      await apagar(ctx, contaDe(res), validar(apagarContaSchema, req, 'query').fecharLoja === 'sim');
      tirarCookie(res, cookieSeguro);
      responder(res, null);
    });
}
