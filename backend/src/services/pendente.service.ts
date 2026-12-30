import { PENDENTE_DIAS } from '../config/conta.ts';
import { hashToken, novoToken } from '../hooks/conta.hook.ts';
import { apagarPendente, guardarPendente, lerPedidoPendente } from '../models/pendente.model.ts';
import type { Consulta, NovaConsulta } from '../types/consulta.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { guardar } from './consulta.service.ts';

/** Guarda o que a pessoa preencheu. Devolve o segredo: no banco fica só o hash. */
export async function esperarConta(db: Db, pedido: NovaConsulta, anterior: string | undefined): Promise<string> {
  const token = novoToken();
  await guardarPendente(db, hashToken(token), pedido, anterior ? hashToken(anterior) : null);
  return token;
}

/** Já com sessão: faz as contas e põe a consulta no histórico. Só se apaga depois, para uma falha não a perder; repetir dá a mesma consulta. */
export async function abrirPendente(ctx: ContextoContas, conta: Conta, token: string): Promise<Consulta | null> {
  const hash = hashToken(token), pedido = await lerPedidoPendente(ctx.db, hash, PENDENTE_DIAS);
  if (!pedido) return null;
  const c = await guardar(ctx, conta, pedido);
  await apagarPendente(ctx.db, hash);
  return c;
}
