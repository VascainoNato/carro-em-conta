import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { PENDENTE_DIAS, SESSAO_DIAS } from '../config/conta.ts';
import { lerBilhete } from '../hooks/bilhete.hook.ts';
import { contaComAcesso, lerSessao } from '../services/sessao.service.ts';
import { pode } from '../config/permissoes.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Permissao } from '../types/permissao.types.ts';
import { ErroApi } from './erroApi.ts';

const NOME = 'sessao', PENDENTE = 'pendente', DIA = 86_400_000;
const opcoes = (secure: boolean): CookieOptions => ({ httpOnly: true, sameSite: 'lax', secure, path: '/' });

export const porCookie = (res: Response, token: string, seguro: boolean) => res.cookie(NOME, token, { ...opcoes(seguro), maxAge: SESSAO_DIAS * DIA });
export const tirarCookie = (res: Response, seguro: boolean) => res.clearCookie(NOME, opcoes(seguro));
type ComCookies = Pick<Request, 'headers'>;
const lerCookie = (req: ComCookies, nome: string) => req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(`${nome}=`))?.slice(nome.length + 1);
export const lerToken = (req: ComCookies) => lerCookie(req, NOME);

/** O segredo da consulta que espera por uma conta. Não abre sessão nenhuma. */
export const porPendente = (res: Response, token: string, seguro: boolean) => res.cookie(PENDENTE, token, { ...opcoes(seguro), maxAge: PENDENTE_DIAS * DIA });
export const tirarPendente = (res: Response, seguro: boolean) => res.clearCookie(PENDENTE, opcoes(seguro));
export const lerPendente = (req: ComCookies) => lerCookie(req, PENDENTE);

/** Só deixa passar quem tem sessão. A conta fica em res.locals.conta. */
export const exigirSessao = (db: Db): RequestHandler => async (req, res, next) => {
  if (res.locals.conta) return next(); // Veio com um bilhete.
  const token = lerToken(req);
  const conta = token ? await lerSessao(db, token) : null;
  if (!conta) throw new ErroApi(401, 'SEM_SESSAO', 'Inicie sessão para continuar.');
  res.locals.conta = conta;
  next();
};
/** As contas que o PDF pede. Não mostram nada de ninguém. */
const CONTAS = ['/api/avaliacoes', '/api/comparacoes', '/api/simulacoes'];
/** Quem traz um bilhete da fila só lê a consulta dele e o nome da conta, e pede as contas do PDF: qualquer outro pedido segue como se não o trouxesse. */
export const aceitarBilhete = (db: Db, segredo: string): RequestHandler => async (req, res, next) => {
  const texto = req.headers['x-bilhete'], bilhete = typeof texto === 'string' ? lerBilhete(segredo, texto) : null;
  if (bilhete && (req.method === 'GET' ? [`/api/conta/consultas/${bilhete.consulta}`, '/api/conta'] : req.method === 'POST' ? CONTAS : []).includes(req.path)) res.locals.conta = (await contaComAcesso(db, bilhete.conta)) ?? undefined;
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
