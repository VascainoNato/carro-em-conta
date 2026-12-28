import { readFile } from 'node:fs/promises';
import pg from 'pg';

/** Prepara o banco de QA para os testes no browser (frontend/e2e): acerta as tabelas e apaga as contas que esses testes criaram. */
const BANCO = 'carros_qa';
/** Só os testes no browser usam este formato. Nenhuma outra conta é apagada. */
const DOS_TESTES = 'e2e-%@exemplo.pt';

const url = new URL(process.env.DATABASE_URL!);
if (process.env.AMBIENTE !== 'qa' || url.pathname !== `/${BANCO}`) throw new Error(`Só corre com AMBIENTE=qa e no banco ${BANCO}.`);

const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  await db.query(await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8'));
  if (!(await db.query('select 1 from anuncio limit 1')).rowCount) throw new Error('O banco de QA está vazio. Corra primeiro: npm run qa:semear');
  for (const tabela of ['convite', 'entrada', 'pausa', 'recuperacao']) await db.query(`delete from ${tabela} where email like $1`, [DOS_TESTES]);
  // Uma loja só sai com o dono: primeiro a equipa.
  for (const tipo of ['vendedor', 'gerente', 'lojista', 'particular']) await db.query('delete from conta where tipo = $1 and email like $2', [tipo, DOS_TESTES]);
} finally { await db.end(); }
