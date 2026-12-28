import { Router, type Request } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { contaDe, exigirPermissao, exigirSessao, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { acessoSchema, consultaIdSchema, consultaSchema, listaSchema, nomeSchema, numeroSchema, procuraSchema, resumoSchema } from '../schemas/consulta.schema.ts';
import { abrir, acessos, cancelar, guardar, listar, partilhar, procurar, procurarNumero, reativar, renomear, resumo, retirarAcesso } from '../services/consulta.service.ts';
import { escolhaStandsSchema } from '../schemas/conta.schema.ts';
import { partilharComStands, partilharSozinha, verStands } from '../services/stands.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const idDe = (req: Request) => validar(consultaIdSchema, req, 'params').id;

/** O histórico de consultas de quem tem sessão. Cada um só gere as suas; o lojista abre também as da loja. */
export const consultaRoutes = (ctx: ContextoContas, db = ctx.db) => Router()
  .use(semCache, exigirSessao(db), exigirPermissao('consultas:proprias'))
  .get('/', async (req, res) => {
    const { consultas, meta } = await listar(db, contaDe(res).id, validar(listaSchema, req, 'query'));
    responder(res, consultas, meta);
  })
  .get('/resumo', async (req, res) => responder(res, await resumo(db, contaDe(res).id, validar(resumoSchema, req, 'query'))))
  .get('/pesquisa', async (req, res) => {
    const { consultas, meta } = await procurar(db, contaDe(res).id, validar(procuraSchema, req, 'query').q);
    responder(res, consultas, meta);
  })
  .get('/numero/:numero', async (req, res) => responder(res, await procurarNumero(db, contaDe(res), validar(numeroSchema, req, 'params').numero)))
  .get('/:id', async (req, res) => {
    const { consulta, propria } = await abrir(db, contaDe(res), idDe(req));
    responder(res, consulta, { propria });
  })
  .post('/', async (req, res) => {
    const c = await guardar(ctx, contaDe(res), validar(consultaSchema, req, 'body'));
    await partilharSozinha(ctx, contaDe(res), c);
    responder(res, c);
  })
  .get('/:id/stands', async (req, res) => responder(res, await verStands(ctx, contaDe(res), idDe(req))))
  .post('/:id/stands', limitarConta(20, 3600), async (req, res) => responder(res, await partilharComStands(ctx, contaDe(res), idDe(req), validar(escolhaStandsSchema, req, 'body').stands)))
  .post('/:id/partilha', async (req, res) => responder(res, await partilhar(db, contaDe(res).id, idDe(req))))
  .patch('/:id', async (req, res) => responder(res, await renomear(ctx, contaDe(res).id, idDe(req), validar(nomeSchema, req, 'body').nome)))
  .post('/:id/reativar', async (req, res) => responder(res, await reativar(ctx, contaDe(res).id, idDe(req))))
  .get('/:id/acessos', async (req, res) => responder(res, await acessos(db, contaDe(res).id, idDe(req))))
  .delete('/:id/acessos/:conversa', async (req, res) => {
    const { id, conversa } = validar(acessoSchema, req, 'params');
    return responder(res, await retirarAcesso(ctx, contaDe(res).id, id, conversa));
  })
  .delete('/:id', async (req, res) => responder(res, await cancelar(ctx, contaDe(res).id, idDe(req))));
