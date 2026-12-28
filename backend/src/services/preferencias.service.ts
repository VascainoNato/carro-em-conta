import { pode } from '../config/permissoes.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { gravarResumo, lerResumo } from '../models/zona.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { Preferencias } from '../types/stands.types.ts';
import { mudarPartilha, verPartilha } from './stands.service.ts';

type Ctx = Pick<ContextoContas, 'db' | 'fila' | 'avisos' | 'partilhaStands'>;
const comResumo = (conta: Conta) => !!conta.loja && pode(conta.tipo, 'mercado:ver');

export async function verPreferencias(ctx: Ctx, conta: Conta): Promise<Preferencias> {
  return { stands: await verPartilha(ctx, conta), resumo: comResumo(conta) ? await lerResumo(ctx.db, conta.id) : null };
}
export async function mudarPreferencias(ctx: Ctx, conta: Conta, p: { stands?: NonNullable<Preferencias['stands']>; resumo?: boolean }): Promise<Preferencias> {
  if (p.stands) await mudarPartilha(ctx, conta, p.stands);
  if (p.resumo !== undefined) {
    if (!comResumo(conta)) throw new ErroApi(403, 'SEM_PERMISSAO', 'Esta opção não está disponível para a sua conta.');
    await gravarResumo(ctx.db, conta.id, p.resumo);
  }
  return verPreferencias(ctx, conta);
}
