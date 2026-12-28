import { emTransacao } from '../config/bd.ts';
import { funcoesCom } from '../config/permissoes.ts';
import { ESTADOS_DA_COLUNA, NOMES_DE_ORIGEM } from '../config/processos.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { pessoasCom } from '../models/loja.model.ts';
import { apagarColuna, contarNasColunas, gravarColuna, lerColunas, lerVersao, mudarDeColuna, subirVersao, trancarQuadro, type LinhaColuna } from '../models/quadro.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import { COLUNAS, type Coluna, type EstadoNoQuadro } from '../types/processo.types.ts';
import type { ColunaQuadro, PedidoQuadro, QuadroLoja } from '../types/quadro.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

export type ColunaLida = Omit<LinhaColuna, 'uuid'> & { id: string; /** Null se for de origem e a loja nunca tiver mexido nas colunas. */ uuid: string | null };
/** As colunas da loja, pela ordem. Quem nunca mexeu nelas tem as seis de origem. */
export async function colunasDa(db: Db, lojaId: string): Promise<ColunaLida[]> {
  const linhas = await lerColunas(db, lojaId);
  if (!linhas.length) return COLUNAS.map(chave => ({ id: chave, uuid: null, chave, nome: NOMES_DE_ORIGEM[chave], ativa: true }));
  return linhas.map(l => ({ ...l, id: l.chave ?? l.uuid }));
}
/** O que fica gravado num processo que está nesta coluna. */
export const estadoNa = (c: ColunaLida): { estado: EstadoNoQuadro; coluna: string | null } => (c.chave ? { estado: ESTADOS_DA_COLUNA[c.chave][0]!, coluna: null } : { estado: 'propria', coluna: c.uuid });

const totalDe = (contas: Awaited<ReturnType<typeof contarNasColunas>>, c: ColunaLida) =>
  contas.filter(x => (c.chave ? ESTADOS_DA_COLUNA[c.chave].includes(x.estado) : x.coluna === c.uuid)).reduce((s, x) => s + x.total, 0);

export async function verQuadro(db: Db, lojaId: string): Promise<QuadroLoja> {
  const [versao, colunas, contas] = await Promise.all([lerVersao(db, lojaId), colunasDa(db, lojaId), contarNasColunas(db, lojaId, { canceladas: true })]);
  return { versao, colunas: colunas.map((c): ColunaQuadro => ({ id: c.id, origem: c.chave, nome: c.nome, ativa: c.ativa, total: totalDe(contas, c) })) };
}

const invalido = (campo: string, mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', mensagem, [{ campo, mensagem }]);
/** Só para aqui se podem mandar as consultas de uma coluna que sai. As outras dizem que alguém avaliou, aprovou ou fechou o negócio. */
const RECEBEM: (Coluna | null)[] = ['consultas', 'proposta', null];

/** Grava o quadro inteiro de uma vez: ou fica tudo, ou não fica nada. */
export async function editarQuadro(ctx: ContextoContas, conta: Conta, pedido: PedidoQuadro): Promise<QuadroLoja> {
  const loja = conta.loja!.id;
  await emTransacao(ctx.db, async t => {
    await trancarQuadro(t, loja, 'editar');
    if (await lerVersao(t, loja) !== pedido.versao) throw new ErroApi(409, 'QUADRO_MUDOU', 'As colunas mudaram entretanto. Veja como estão agora antes de continuar.');
    const antes = await colunasDa(t, loja), contas = await contarNasColunas(t, loja, { canceladas: true });
    if (pedido.colunas.some(c => c.id && !antes.some(a => a.id === c.id))) throw invalido('colunas', 'Uma destas colunas já não existe.');
    const fica = (id: string) => pedido.colunas.some(c => c.id === id), saem = antes.filter(a => a.ativa && !fica(a.id));
    for (const c of saem) {
      if (!totalDe(contas, c)) continue;
      const id = pedido.destinos[c.id], destino = antes.find(a => a.id === id);
      if (!destino || !fica(destino.id) || !RECEBEM.includes(destino.chave)) throw invalido(`destinos.${c.id}`, `Escolha para onde vão as consultas de "${c.nome}".`);
      await mudarDeColuna(t, loja, { estados: c.chave ? ESTADOS_DA_COLUNA[c.chave] : ['propria'], coluna: c.chave ? null : c.uuid }, estadoNa(destino), conta.id, { de: c.nome, para: pedido.colunas.find(x => x.id === destino.id)!.nome, eliminada: true });
    }
    for (const [ordem, { id, nome }] of pedido.colunas.entries()) {
      const c = antes.find(a => a.id === id);
      await gravarColuna(t, loja, { uuid: c?.uuid ?? null, chave: c?.chave ?? null, nome, ordem, ativa: true });
    }
    // As de origem ficam guardadas, para poderem voltar. As da loja apagam-se.
    for (const c of antes.filter(a => !fica(a.id))) {
      if (c.chave) await gravarColuna(t, loja, { ...c, ordem: 100 + COLUNAS.indexOf(c.chave), ativa: false });
      else await apagarColuna(t, loja, c.uuid!);
    }
    await subirVersao(t, loja);
  });
  ctx.avisos.enviar((await pessoasCom(ctx.db, loja, funcoesCom('processos:usar'))).map(p => p.id), { tipo: 'quadro' });
  return verQuadro(ctx.db, loja);
}
