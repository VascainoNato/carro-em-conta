import type { Db } from '../types/db.types.ts';
import type { EnvioStock, EstadoStock } from '../types/garagem.types.ts';

const LER = 'select s.*, c.nome pessoa from stock_envio s left join conta c on c.id = s.conta_id';
const tratar = (l: any): EnvioStock => ({ id: l.id, nome: l.nome, tamanho: l.tamanho, estado: l.estado, pessoa: l.pessoa, criadoEm: new Date(l.criado_em).toISOString(), mudouEm: new Date(l.mudou_em).toISOString() });

/** Undefined se a loja já enviou os de hoje. */
export async function inserirEnvio(db: Db, e: { loja: string; conta: string; nome: string; tamanho: number }, maximo: number): Promise<string | undefined> {
  return (await db.query(`insert into stock_envio (loja_id, conta_id, nome, tamanho) select $1::uuid, $2::uuid, $3::text, $4::int
    where (select count(*) from stock_envio where loja_id = $1::uuid and criado_em > now() - interval '1 day') < $5::int returning id`, [e.loja, e.conta, e.nome, e.tamanho, maximo])).rows[0]?.id;
}
export async function apagarEnvio(db: Db, id: string) { await db.query('delete from stock_envio where id = $1', [id]); }
export async function listarEnvios(db: Db, loja: string, quantos: number): Promise<EnvioStock[]> {
  return (await db.query(`${LER} where s.loja_id = $1 order by s.criado_em desc, s.id limit $2`, [loja, quantos])).rows.map(tratar);
}

/** Para quem trata dos ficheiros, na linha de comandos. */
export async function envioComLoja(db: Db, id: string): Promise<(EnvioStock & { loja: string }) | undefined> {
  const l = (await db.query(`${LER} where s.id = $1`, [id])).rows[0];
  return l && { ...tratar(l), loja: l.loja_id };
}
export async function listarPorTratar(db: Db): Promise<{ id: string; loja: string; nome: string; estado: EstadoStock; criado: string }[]> {
  return (await db.query(`select s.id, d.nome_stand loja, s.nome, s.estado, to_char(s.criado_em at time zone 'Europe/Lisbon', 'YYYY-MM-DD HH24:MI') criado from stock_envio s join loja l on l.id = s.loja_id join conta d on d.id = l.dono_id where s.estado <> 'concluido' order by s.criado_em`)).rows;
}
export async function mudarEstado(db: Db, id: string, estado: EstadoStock): Promise<boolean> {
  return (await db.query('update stock_envio set estado = $2, mudou_em = now() where id = $1 and estado <> $2 returning id', [id, estado])).rows.length > 0;
}
