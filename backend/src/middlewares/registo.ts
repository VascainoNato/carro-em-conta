import type { RequestHandler } from 'express';

/** Regista sucesso ou falha de cada pedido. Só o caminho: o que a pessoa escreveu não vai para o registo. */
export const registo: RequestHandler = (req, res, next) => {
  const inicio = performance.now();
  const caminho = req.path;
  res.on('finish', () => console.log(JSON.stringify({
    pedidoId: res.locals.pedidoId, metodo: req.method, caminho, estado: res.statusCode,
    resultado: res.statusCode < 400 ? 'sucesso' : 'falha', ms: Math.round(performance.now() - inicio),
  })));
  next();
};
