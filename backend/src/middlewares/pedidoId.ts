import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

/** Identifica cada pedido, para ligar um erro no ecrã à linha certa do registo. */
export const pedidoId: RequestHandler = (_req, res, next) => {
  res.locals.pedidoId = randomUUID();
  res.setHeader('x-pedido-id', res.locals.pedidoId);
  next();
};
