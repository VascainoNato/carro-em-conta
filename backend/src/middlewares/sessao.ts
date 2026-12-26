import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { SESSAO_DIAS } from '../config/conta.ts';
import { lerSessao } from '../services/sessao.service.ts';
import type { Conta, TipoConta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import { ErroApi } from './erroApi.ts';

const NOME = 'sessao';
const opcoes = (secure: boolean): CookieOptions => ({ httpOnly: true, sameSite: 'lax', secure, path: '/' });

export const porCookie = (res: Response, token: string, seguro: boolean) => res.cookie(NOME, token, { ...opcoes(seguro), maxAge: SESSAO_DIAS * 86_400_000 });
export const tirarCookie = (res: Response, seguro: boolean) => res.clearCookie(NOME, opcoes(seguro));
export const lerToken = (req: Request) => req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(`${NOME}=`))?.slice(NOME.length + 1);

/** Só deixa passar quem tem sessão. A conta fica em res.locals.conta. */
export const exigirSessao = (db: Db): RequestHandler => async (req, res, next) => {
  const token = lerToken(req);
  const conta = token ? await lerSessao(db, token) : null;
  if (!conta) throw new ErroApi(401, 'SEM_SESSAO', 'Entre na sua conta para continuar.');
  res.locals.conta = conta;
  next();
};
export const contaDe = (res: Response) => res.locals.conta as Conta;

/** Usar depois de exigirSessao. */
export const exigirTipo = (tipo: TipoConta): RequestHandler => (_req, res, next) => {
  if (contaDe(res).tipo !== tipo) throw new ErroApi(403, 'SEM_PERMISSAO', `Esta função é só para contas de ${tipo}.`);
  next();
};

/** Uma sessão nunca pode ficar guardada numa cache. */
export const semCache: RequestHandler = (_req, res, next) => { res.setHeader('cache-control', 'no-store'); next(); };
