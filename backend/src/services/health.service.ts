import type { Ambiente } from '../config/ambiente.ts';
import { tratarFontes } from '../hooks/health.hook.ts';
import { fontesComUltimaRecolha } from '../models/health.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Health } from '../types/health.types.ts';

export async function verificarHealth(db: Db, ambiente: Ambiente): Promise<Health> {
  return { api: 'ok', banco: 'ok', ambiente, fontes: tratarFontes(await fontesComUltimaRecolha(db)) };
}
