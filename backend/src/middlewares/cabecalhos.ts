import type { RequestHandler } from 'express';

/** A API só responde dados: nada do que sai daqui pode ser aberto como página nem posto numa moldura. */
export const cabecalhos: RequestHandler = (_req, res, next) => {
  res.set({ 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'; sandbox", 'referrer-policy': 'no-referrer' });
  next();
};
