import { readFile } from 'node:fs/promises';
import { after } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { registarFonte } from '../../src/coletor/comparar.ts';
import type { Db } from '../../src/types/db.types.ts';

const abertas: PGlite[] = [];
// Uma base por fechar mantém o processo vivo depois do último teste.
after(() => Promise.all(abertas.map(p => p.close())));

const extensions = { pg_trgm, unaccent };
/** Criar um banco e o schema demora muito mais do que copiá-lo: faz-se uma vez por ficheiro de testes, e cada teste recebe a sua cópia. */
let molde: Promise<Blob | File> | null = null;
async function criarMolde() {
  const p = new PGlite({ extensions });
  await p.exec(await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8'));
  try { return await p.dumpDataDir('none'); } finally { await p.close(); }
}

/** Banco em memória com o schema real e as fontes indicadas já autorizadas. */
export async function bd(...fontes: string[]): Promise<Db> {
  const p = new PGlite({ extensions, loadDataDir: await (molde ??= criarMolde()) });
  abertas.push(p);
  for (const nome of fontes) await registarFonte(p, nome, 'teste');
  return p;
}
