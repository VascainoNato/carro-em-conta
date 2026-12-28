import express, { Router, type Request } from 'express';
import { STOCK_MAXIMO } from '../config/garagem.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { limitarConta } from '../middlewares/limitarConta.ts';
import { responder } from '../middlewares/resposta.ts';
import { contaDe, exigirPermissao, exigirSessao, lojaDe, semCache } from '../middlewares/sessao.ts';
import { validar } from '../middlewares/validar.ts';
import { daConsultaSchema, ficheiroSchema, garagemSchema, viaturaIdSchema, viaturaSchema } from '../schemas/garagem.schema.ts';
import { abrirViatura, garagem, guardarDaConsulta, juntarViatura, mudarViatura, tirarViatura } from '../services/garagem.service.ts';
import { enviosDa, receberStock } from '../services/stock.service.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const idDe = (req: Request) => validar(viaturaIdSchema, req, 'params').id;

/** Minha Garagem. A de uma loja é a mesma para toda a equipa; quem a pode mudar está em services/garagem.service.ts. */
export function garagemRoutes(ctx: ContextoContas) {
  const { db } = ctx, ritmo = limitarConta(60, 60), stock = exigirPermissao('stock:gerir');
  return Router()
    .use(semCache, exigirSessao(db), exigirPermissao('garagem:usar'))
    .get('/', async (req, res) => {
      const { carros, meta } = await garagem(db, contaDe(res), validar(garagemSchema, req, 'query'));
      responder(res, carros, { ...meta });
    })
    .post('/', ritmo, async (req, res) => responder(res, await juntarViatura(ctx, contaDe(res), validar(viaturaSchema, req, 'body'))))
    .post('/consultas', ritmo, async (req, res) => responder(res, await guardarDaConsulta(ctx, contaDe(res), validar(daConsultaSchema, req, 'body').consulta)))
    .get('/stock', stock, async (_req, res) => responder(res, await enviosDa(db, lojaDe(res))))
    // O ficheiro é o próprio corpo do pedido.
    .post('/stock', stock, limitarConta(20, 3600), express.raw({ type: 'application/octet-stream', limit: STOCK_MAXIMO }), async (req, res) => {
      if (!Buffer.isBuffer(req.body) || !req.body.length) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'O ficheiro está vazio.');
      responder(res, await receberStock(ctx, contaDe(res), validar(ficheiroSchema, req, 'query').nome, req.body));
    })
    .get('/:id', async (req, res) => responder(res, await abrirViatura(db, contaDe(res), idDe(req))))
    .put('/:id', ritmo, async (req, res) => responder(res, await mudarViatura(db, contaDe(res), idDe(req), validar(viaturaSchema, req, 'body'))))
    .delete('/:id', async (req, res) => responder(res, await tirarViatura(db, contaDe(res), idDe(req))));
}
