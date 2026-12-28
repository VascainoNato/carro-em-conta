import express from 'express';
import type { Ambiente } from './config/ambiente.ts';
import { cabecalhos } from './middlewares/cabecalhos.ts';
import { naoEncontrado, tratarErros } from './middlewares/erros.ts';
import { pedidoId } from './middlewares/pedidoId.ts';
import { registo } from './middlewares/registo.ts';
import { aceitarBilhete } from './middlewares/sessao.ts';
import { avaliacaoRoutes, catalogoRoutes } from './routes/avaliacao.routes.ts';
import { comparacaoRoutes } from './routes/comparacao.routes.ts';
import { consultaRoutes } from './routes/consulta.routes.ts';
import { contaRoutes } from './routes/conta.routes.ts';
import { chatRoutes } from './routes/chat.routes.ts';
import { conviteRoutes, lojaRoutes } from './routes/loja.routes.ts';
import { healthRoutes } from './routes/health.routes.ts';
import { mercadoRoutes } from './routes/mercado.routes.ts';
import { linkRoutes, partilhaRoutes } from './routes/partilha.routes.ts';
import { pesquisaRoutes } from './routes/pesquisa.routes.ts';
import { simulacaoRoutes } from './routes/simulacao.routes.ts';
import type { Db } from './types/db.types.ts';
import type { Contas } from './types/sessao.types.ts';

/** Recebe o banco e o correio de fora, para os testes usarem um banco em memória e um correio falso. Sem contas, essas rotas não existem. */
export function criarApp(db: Db, ambiente: Ambiente = 'real', contas?: Contas) {
  const app = express();
  app.disable('x-powered-by');
  app.use(pedidoId, registo, cabecalhos, express.json({ limit: '50kb' }));
  app.use('/api/health', healthRoutes(db, ambiente));
  app.use('/api/pesquisa', pesquisaRoutes(db));
  app.use('/api/mercado', mercadoRoutes(db));
  app.use('/api/catalogo', catalogoRoutes(db));
  app.use('/api/avaliacoes', avaliacaoRoutes(db));
  app.use('/api/comparacoes', comparacaoRoutes(db));
  app.use('/api/simulacoes', simulacaoRoutes());
  if (contas) app.use(aceitarBilhete(db, contas.segredo));
  if (contas) app.use('/api/conta/consultas', consultaRoutes({ db, ...contas }));
  if (contas) app.use('/api/conta/partilhas', partilhaRoutes(db));
  if (contas) app.use('/api/partilhas', linkRoutes(db));
  if (contas) app.use('/api/loja', lojaRoutes({ db, ...contas }));
  if (contas) app.use('/api/chat', chatRoutes({ db, ...contas }));
  if (contas) app.use('/api/convites', conviteRoutes({ db, ...contas }));
  if (contas) app.use('/api', contaRoutes({ db, ...contas }));
  app.use(naoEncontrado);
  app.use(tratarErros);
  return app;
}
