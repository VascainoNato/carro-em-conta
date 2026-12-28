import { PARTILHA_DIAS } from '../config/conta.ts';
import { hashToken } from '../hooks/conta.hook.ts';
import { metaDaPagina } from '../hooks/pagina.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { obterConsulta } from '../models/consulta.model.ts';
import { apagarPartilha, estadoDosHashes, inserirPartilha, listarPartilhas } from '../models/partilha.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import type { EstadoLinks } from '../types/partilha.types.ts';
import { quemAbre } from '../hooks/consulta.hook.ts';

export async function registarLink(db: Db, conta: Conta, { codigo, titulo, consulta }: { codigo: string; titulo: string; consulta?: string }): Promise<null> {
  // Só fica presa a uma consulta que esta pessoa pode abrir.
  if (consulta && !(await obterConsulta(db, quemAbre(conta), consulta))) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
  await inserirPartilha(db, conta.id, hashToken(codigo), titulo, PARTILHA_DIAS, consulta ?? null);
  return null;
}
export async function listarLinks(db: Db, contaId: string, f: Fatia) {
  const { links, total } = await listarPartilhas(db, contaId, f);
  return { links, meta: metaDaPagina(total, f) };
}
export async function revogarLink(db: Db, contaId: string, id: string): Promise<null> {
  await apagarPartilha(db, contaId, id);
  return null;
}
/** Os códigos que não vierem em nenhuma das listas acabaram de vez. */
export async function linksAtivos(db: Db, codigos: string[]): Promise<EstadoLinks> {
  const estados = await estadoDosHashes(db, codigos.map(hashToken)), com = (suspenso: boolean) => codigos.filter(c => estados.get(hashToken(c)) === suspenso);
  return { ativos: com(false), suspensos: com(true) };
}
