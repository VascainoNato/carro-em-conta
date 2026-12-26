import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { lerDistrito } from '../config/distritos.ts';
import { gravarConcelhos } from '../models/concelho.model.ts';
import type { Concelho } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';

/** Carrega os 308 concelhos. Pode correr as vezes que for preciso. */
export async function carregarConcelhos(db: Db) {
  const linhas = parse(await readFile(new URL('../../db/concelhos.csv', import.meta.url), 'utf8'), { columns: true, delimiter: ';' }) as Record<string, string>[];
  await gravarConcelhos(db, linhas.map(l => ({ ...l as unknown as Concelho, zona: lerDistrito(l.distrito)!, latitude: Number(l.latitude), longitude: Number(l.longitude) })));
}
