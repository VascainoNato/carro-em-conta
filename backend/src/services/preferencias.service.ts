import { pode } from '../config/permissoes.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { gravarResumo, lerResumo } from '../models/zona.model.ts';
import { gravarEmailsPedidos, lerEmailsPedidos } from '../models/solicitacao.model.ts';
import { gravarPartilha, lerPartilha } from '../models/stands.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { Preferencias } from '../types/stands.types.ts';
import { podePedir } from './solicitacao.service.ts';

type Ctx = Pick<ContextoContas, 'db' | 'fila' | 'avisos' | 'partilhaStands'>;
const comResumo = (conta: Conta) => !!conta.loja && pode(conta.tipo, 'resumo:receber'), comPedidos = (conta: Conta) => !!conta.loja && pode(conta.tipo, 'solicitacoes:gerir');
function exigir(aplica: boolean) { if (!aplica) throw new ErroApi(403, 'SEM_PERMISSAO', 'Esta opção não está disponível para a sua conta.'); }

export async function verPreferencias(ctx: Ctx, conta: Conta): Promise<Preferencias> {
  return {
    stands: podePedir(ctx, conta) ? await lerPartilha(ctx.db, conta.id) : null, resumo: comResumo(conta) ? await lerResumo(ctx.db, conta.id) : null,
    pedidos: comPedidos(conta) ? await lerEmailsPedidos(ctx.db, conta.id) : null,
  };
}
export async function mudarPreferencias(ctx: Ctx, conta: Conta, p: { stands?: NonNullable<Preferencias['stands']>; resumo?: boolean; pedidos?: boolean }): Promise<Preferencias> {
  if (p.stands) { exigir(podePedir(ctx, conta)); await gravarPartilha(ctx.db, conta.id, p.stands); }
  if (p.pedidos !== undefined) { exigir(comPedidos(conta)); await gravarEmailsPedidos(ctx.db, conta.id, p.pedidos); }
  if (p.resumo !== undefined) { exigir(comResumo(conta)); await gravarResumo(ctx.db, conta.id, p.resumo); }
  return verPreferencias(ctx, conta);
}
