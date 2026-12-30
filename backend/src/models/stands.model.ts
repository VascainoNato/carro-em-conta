import { STANDS_DIAS } from '../config/stands.ts';
import type { Db } from '../types/db.types.ts';
import type { PartilhaStands } from '../types/stands.types.ts';

export async function apagarPedidosAntigos(db: Db) { await db.query('delete from pedido_stand where criado_em < now() - make_interval(days => $1::int)', [STANDS_DIAS]); }

export async function lerPartilha(db: Db, conta: string): Promise<PartilhaStands> { return (await db.query("select case partilha_stands when 'nunca' then 'nunca' else 'perguntar' end p from conta where id = $1", [conta])).rows[0].p; }
/** Guarda-se quando foi escolhida: é a autorização da pessoa. */
export async function gravarPartilha(db: Db, conta: string, p: PartilhaStands) { await db.query('update conta set partilha_stands_em = case when partilha_stands = $2 then partilha_stands_em else now() end, partilha_stands = $2 where id = $1', [conta, p]); }
