import type { Db } from '../types/db.types.ts';

/** Quantas respostas ficam guardadas. Ao encher, sai a que não é usada há mais tempo. */
const MAXIMO = 500;
/** De quanto em quanto tempo se vê se houve uma recolha, e quanto dura uma resposta mesmo sem recolhas (o "npm run bd" também muda anúncios). */
const VERIFICAR = 5_000, VALIDADE = 10 * 60_000;

interface Guardada { valor: Promise<unknown>; ate: number }
interface Cache { respostas: Map<string, Guardada>; versao: string; vistaEm: number; aVer: Promise<void> | null }
const caches = new WeakMap<Db, Cache>();

/** Só o servidor a liga: nos testes e no coletor, cada pedido lê o banco. */
export const ligarCache = (db: Db): void => { caches.set(db, { respostas: new Map(), versao: '', vistaEm: 0, aVer: null }); };

/** Uma recolha nova deita tudo fora: os preços só mudam com ela. */
async function verVersao(db: Db, c: Cache) {
  const versao = String((await db.query('select coalesce(max(id), 0) v from execucao')).rows[0].v);
  if (versao !== c.versao) { c.respostas.clear(); c.versao = versao; }
  c.vistaEm = Date.now();
}

/** Só para respostas iguais para toda a gente: nunca guardar aqui dados de uma conta. Pedidos iguais ao mesmo tempo fazem uma só conta. */
export async function lembrar<T>(db: Db, nome: string, pedido: unknown, fazer: () => Promise<T>): Promise<T> {
  const c = caches.get(db);
  if (!c) return fazer();
  if (Date.now() - c.vistaEm > VERIFICAR) await (c.aVer ??= verVersao(db, c).finally(() => { c.aVer = null; }));
  const chave = `${nome}:${JSON.stringify(pedido)}`, tida = c.respostas.get(chave);
  c.respostas.delete(chave);
  if (tida && tida.ate > Date.now()) { c.respostas.set(chave, tida); return tida.valor as Promise<T>; }
  const nova: Guardada = { valor: fazer(), ate: Date.now() + VALIDADE };
  c.respostas.set(chave, nova);
  if (c.respostas.size > MAXIMO) c.respostas.delete(c.respostas.keys().next().value!);
  // Uma falha não fica guardada.
  nova.valor.catch(() => { if (c.respostas.get(chave) === nova) c.respostas.delete(chave); });
  return nova.valor as Promise<T>;
}
