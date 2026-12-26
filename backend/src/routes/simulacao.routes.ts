import { Router } from 'express';
import { responder } from '../middlewares/resposta.ts';
import { validar } from '../middlewares/validar.ts';
import { simulacaoSchema } from '../schemas/simulacao.schema.ts';
import { simular } from '../services/simulacao.service.ts';

export const simulacaoRoutes = () =>
  Router().post('/', (req, res) => responder(res, simular(validar(simulacaoSchema, req, 'body'))));
