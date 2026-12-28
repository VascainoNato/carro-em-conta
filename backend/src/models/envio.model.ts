import type { Db } from '../types/db.types.ts';

/** A consulta e o email da conta. "parada" são os segundos desde a última vez que mudou. Undefined se já não for para enviar. */
export async function consultaPorEnviar(db: Db, id: string): Promise<{ numero: string; conta: string; email: string; calculadora: boolean; parada: number } | undefined> {
  return (await db.query(`select q.numero, c.id conta, c.email, q.tipo_lista = 'calculadora' calculadora, extract(epoch from now() - q.feita_em)::float8 parada
    from consulta q join conta c on c.id = q.conta_id where q.id = $1 and q.cancelada_em is null and c.suspensa_em is null`, [id])).rows[0];
}

/** Falso se a conta já chegou ao limite da última hora. */
export async function registarEnvio(db: Db, conta: string, maximo: number): Promise<boolean> {
  return (await db.query(`insert into envio (conta_id) select $1::uuid where (select count(*) from envio where conta_id = $1::uuid and feito_em > now() - interval '1 hour') < $2::int returning 1`, [conta, maximo])).rows.length > 0;
}
