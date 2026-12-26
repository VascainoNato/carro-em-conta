import type { Db } from '../types/db.types.ts';
import type { FonteBruta } from '../types/health.types.ts';

export async function fontesComUltimaRecolha(db: Db): Promise<FonteBruta[]> {
  return (await db.query(`select f.nome, f.autorizada, max(e.data) filter (where e.estado = 'completa')::text ultima_recolha
    from fonte f left join execucao e on e.fonte_id = f.id group by f.id order by f.id`)).rows;
}
