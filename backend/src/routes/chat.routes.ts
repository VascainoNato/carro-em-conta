import { Router, type Response } from 'express';
import { ANEXOS_POR_HORA, MENSAGENS_POR_MINUTO } from '../config/chat.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lerToken, lojaDe, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { anexoIdSchema, anexoSchema, conversaIdSchema, conversasSchema, diretaSchema, grupoSchema, lidaSchema, mensagemIdSchema, mensagemSchema, paginaSchema, partilharSchema } from '../schemas/chat.schema.ts';
import { abrirAnexo, apagar, conversarCom, conversas, enviar, guardarGrupo, ler, mensagens, partilharConsulta, pessoas, receberAnexo } from '../services/chat.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const quem = (res: Response) => ({ conta: contaDe(res).id, loja: contaDe(res).loja?.id ?? null }), daEquipa = (res: Response) => ({ conta: contaDe(res).id, loja: lojaDe(res) });

/** O chat interno de uma loja, e as conversas dela com clientes. Cada service confirma que a pessoa está na conversa. */
export function chatRoutes(ctx: ContextoContas) {
  const { db } = ctx, equipa = exigirPermissao('chat:usar'), grupos = exigirPermissao('chat:grupos'), ritmo = limitarConta(MENSAGENS_POR_MINUTO, 60);
  const conversa = (req: Parameters<typeof validar>[1]) => validar(conversaIdSchema, req, 'params').id;
  return Router()
    .use(semCache, exigirSessao(db), exigirPermissao('chat:conversar'))
    .get('/pessoas', equipa, async (_req, res) => responder(res, await pessoas(ctx, daEquipa(res))))
    .get('/conversas', async (req, res) => responder(res, await conversas(db, quem(res), validar(conversasSchema, req, 'query'))))
    .post('/conversas/direta', equipa, ritmo, async (req, res) => responder(res, await conversarCom(ctx, daEquipa(res), validar(diretaSchema, req, 'body').pessoa)))
    .post('/conversas/grupo', grupos, ritmo, async (req, res) => responder(res, await guardarGrupo(ctx, daEquipa(res), validar(grupoSchema, req, 'body'))))
    .put('/conversas/:id/grupo', grupos, async (req, res) => responder(res, await guardarGrupo(ctx, daEquipa(res), validar(grupoSchema, req, 'body'), conversa(req))))
    .get('/conversas/:id/mensagens', async (req, res) => {
      const r = await mensagens(db, quem(res), conversa(req), validar(paginaSchema, req, 'query').antes);
      responder(res, r.mensagens, r.meta);
    })
    .post('/conversas/:id/mensagens', ritmo, async (req, res) => responder(res, await enviar(ctx, quem(res), conversa(req), validar(mensagemSchema, req, 'body'))))
    .post('/conversas/:id/consultas', ritmo, async (req, res) => responder(res, await partilharConsulta(ctx, quem(res), lerToken(req)!, conversa(req), validar(partilharSchema, req, 'body'))))
    .put('/conversas/:id/lida', async (req, res) => responder(res, await ler(ctx, quem(res), conversa(req), validar(lidaSchema, req, 'body').ate)))
    .delete('/mensagens/:id', async (req, res) => responder(res, await apagar(ctx, quem(res), validar(mensagemIdSchema, req, 'params').id)))
    // O ficheiro é o próprio corpo do pedido, para se escrever no disco à medida que chega.
    .post('/anexos', limitarConta(ANEXOS_POR_HORA, 3600), async (req, res) => {
      if (!req.is('application/octet-stream')) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Envie o ficheiro como application/octet-stream.');
      responder(res, await receberAnexo(ctx, quem(res), validar(anexoSchema, req, 'query'), req, Number(req.headers['content-length']) || 0));
    })
    .get('/anexos/:id', async (req, res, next) => {
      const a = await abrirAnexo(ctx, quem(res), validar(anexoIdSchema, req, 'params').id);
      // O navegador pode guardá-lo, mas confirma sempre primeiro que a pessoa ainda tem acesso.
      res.set({ 'content-type': a.mime, 'cache-control': 'private, no-cache' });
      if (a.tipo === 'documento') res.attachment(a.nome).type(a.mime); else res.set('content-disposition', 'inline');
      res.sendFile(a.caminho, { cacheControl: false, dotfiles: 'allow' }, e => { if (e && !res.headersSent) next(new ErroApi(404, 'NAO_ENCONTRADO', 'Este ficheiro já não existe.')); });
    });
}
