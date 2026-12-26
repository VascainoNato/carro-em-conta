import { PARTILHA_DIAS } from '../config/conta.ts';
import { hashToken } from '../hooks/conta.hook.ts';
import { apagarPartilha, hashesAtivos, inserirPartilha, listarPartilhas } from '../models/partilha.model.ts';
import type { Db } from '../types/db.types.ts';

export async function registarLink(db: Db, contaId: string, { codigo, titulo }: { codigo: string; titulo: string }): Promise<null> {
  await inserirPartilha(db, contaId, hashToken(codigo), titulo, PARTILHA_DIAS);
  return null;
}
export const listarLinks = (db: Db, contaId: string) => listarPartilhas(db, contaId);
export async function revogarLink(db: Db, contaId: string, id: string): Promise<null> {
  await apagarPartilha(db, contaId, id);
  return null;
}
/** Dos códigos pedidos, os que ainda abrem. */
export async function linksAtivos(db: Db, codigos: string[]): Promise<string[]> {
  const ativos = await hashesAtivos(db, codigos.map(hashToken));
  return codigos.filter(c => ativos.has(hashToken(c)));
}
