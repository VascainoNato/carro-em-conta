import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { hoje, somarDias } from '../config/datas.ts';
import { guardar, registarFonte } from '../coletor/comparar.ts';
import { carregarConcelhos } from '../coletor/concelhos.ts';
import { extrairListagem } from '../coletor/extrair.ts';
import { fontesSimuladas, SERVIDOR_MOCK } from '../coletor/fontes.ts';
import type { AnuncioLido } from '../types/anuncio.types.ts';
import { distritoFicticio, SITES, simularMercado } from './gerador.ts';
import { paginaListagem, POR_PAGINA } from './paginas.ts';

/** Refaz o banco de QA com 30 dias de história, o máximo de retenção dos registos de QA. */
const DIAS = 30;
const BANCO = 'carros_qa';

const url = new URL(process.env.DATABASE_URL!);
// Este programa apaga tudo antes de começar: só pode correr no banco de QA.
if (process.env.AMBIENTE !== 'qa' || url.pathname !== `/${BANCO}`) throw new Error(`Só corre com AMBIENTE=qa e no banco ${BANCO}.`);

const admin = new pg.Client({ connectionString: new URL('/postgres', url).href });
await admin.connect();
if (!(await admin.query('select 1 from pg_database where datname = $1', [BANCO])).rowCount) await admin.query(`create database ${BANCO}`);
await admin.end();

const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  await db.query('drop schema public cascade; create schema public');
  await db.query(await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8'));
  await carregarConcelhos(db);
  for (const f of fontesSimuladas) await registarFonte(db, f.nome, f.autorizacaoRef);
  const fim = hoje(), inicio = somarDias(fim, 1 - DIAS);
  for (const { data, carros } of simularMercado(fim)) {
    if (data < inicio) continue;
    for (const [i, site] of SITES.entries()) {
      const f = fontesSimuladas[i]!, doSite = carros.filter(c => c.site === site), anuncios: AnuncioLido[] = [];
      // Passa pelo mesmo leitor de HTML da recolha verdadeira.
      for (let p = 1; p <= Math.ceil(doSite.length / POR_PAGINA); p++) anuncios.push(...extrairListagem(paginaListagem(doSite, p), SERVIDOR_MOCK, f.linkAnuncio));
      if (anuncios.length !== doSite.length) throw new Error(`${f.nome}: leu ${anuncios.length} de ${doSite.length}`);
      // A página simulada não mostra o distrito: junta-se aqui.
      const porId = new Map(doSite.map(c => [c.id, distritoFicticio(c)]));
      for (const a of anuncios) a.distrito = porId.get(a.idExterno) ?? null;
      const r = await guardar(db, f.nome, { anuncios, completa: true, nota: null }, data);
      if (data === fim) console.log(r);
    }
  }
  await db.query('analyze');
} finally { await db.end(); }
