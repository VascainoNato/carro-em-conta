import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { SESSAO_DIAS } from '../config/conta.ts';
import { lerBilhete } from '../hooks/bilhete.hook.ts';
import { contaComAcesso, lerSessao } from '../services/sessao.service.ts';
import { pode } from '../config/permissoes.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Permissao } from '../types/permissao.types.ts';
import { ErroApi } from './erroApi.ts';

const NOME = 'sessao';
const opcoes = (secure: boolean): CookieOptions => ({ httpOnly: true, sameSite: 'lax', secure, path: '/' });

export const porCookie = (res: Response, token: string, seguro: boolean) => res.cookie(NOME, token, { ...opcoes(seguro), maxAge: SESSAO_DIAS * 86_400_000 });
export const tirarCookie = (res: Response, seguro: boolean) => res.clearCookie(NOME, opcoes(seguro));
export const lerToken = (req: Pick<Request, 'headers'>) => req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(`${NOME}=`))?.slice(NOME.length + 1);

/** Só deixa passar quem tem sessão. A conta fica em res.locals.conta. */
export const exigirSessao = (db: Db): RequestHandler => async (req, res, next) => {
  if (res.locals.conta) return next(); // Veio com um bilhete.
  const token = lerToken(req);
  const conta = token ? await lerSessao(db, token) : null;
  if (!conta) throw new ErroApi(401, 'SEM_SESSAO', 'Inicie sessão para continuar.');
  res.locals.conta = conta;
  next();
};
/** Quem traz um bilhete da fila só lê a consulta dele e o nome da conta: qualquer outro pedido segue como se não o trouxesse. */
export const aceitarBilhete = (db: Db, segredo: string): RequestHandler => async (req, res, next) => {
  const texto = req.headers['x-bilhete'], bilhete = typeof texto === 'string' ? lerBilhete(segredo, texto) : null;
  if (bilhete && req.method === 'GET' && [`/api/conta/consultas/${bilhete.consulta}`, '/api/conta'].includes(req.path)) res.locals.conta = (await contaComAcesso(db, bilhete.conta)) ?? undefined;
  next();
};
export const contaDe = (res: Response) => res.locals.conta as Conta;

/** A loja de quem fez o pedido. Usar só atrás de uma permissão que o particular não tem. */
export function lojaDe(res: Response): string {
  const { loja } = contaDe(res);
  if (!loja) throw semPermissao();
  return loja.id;
}

const semPermissao = () => new ErroApi(403, 'SEM_PERMISSAO', 'A sua conta não tem acesso a esta parte.');
/** Usar depois de exigirSessao. O que cada função pode está em config/permissoes.ts. */
export const exigirPermissao = (permissao: Permissao): RequestHandler => (_req, res, next) => {
  if (!pode(contaDe(res).tipo, permissao)) throw semPermissao();
  next();
};

/** Uma sessão nunca pode ficar guardada numa cache. */
export const semCache: RequestHandler = (_req, res, next) => { res.setHeader('cache-control', 'no-store'); next(); };
