import { emTransacao } from '../config/bd.ts';
import { TERMOS_VERSAO } from '../config/conta.ts';
import { pode } from '../config/permissoes.ts';
import { tratarConta } from '../hooks/conta.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { existeConcelho, listarConcelhos } from '../models/concelho.model.ts';
import { apagarConta, atualizarConta, atualizarStand, contaPorEmail, contaPorId, nifEmUso, passarAParticular } from '../models/conta.model.ts';
import { apagarSoltosDe, ficheirosDoCliente } from '../models/conversaCliente.model.ts';
import { criarLoja, equipaDa } from '../models/loja.model.ts';
import { apagarRastoDosPedidos } from '../models/solicitacao.model.ts';
import type { Conta, Disponibilidade, MoradaEntrada, MudancaTipo } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { pedirCodigo } from './sessao.service.ts';
import { exigirSemPedidos } from './solicitacao.service.ts';

export async function confirmarConcelho(db: Db, m?: MoradaEntrada) {
  if (m && !await existeConcelho(db, m.concelho))
    throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'morada.concelho', mensagem: 'Escolha o concelho.' }]);
}

export async function disponibilidade(db: Db, { email, nif }: { email: string; nif?: string }): Promise<Disponibilidade> {
  const [conta, usado] = await Promise.all([contaPorEmail(db, email), nif ? nifEmUso(db, nif) : false]);
  return { emailLivre: conta === undefined, nifLivre: !usado };
}

/** A conta só é criada quando o código for confirmado. */
export async function registar(ctx: ContextoContas, r: { email: string; nome: string; morada: MoradaEntrada }) {
  await confirmarConcelho(ctx.db, r.morada);
  return pedirCodigo(ctx, r.email, { nome: r.nome, morada: r.morada, termosVersao: TERMOS_VERSAO, termosAceitesEm: new Date().toISOString() });
}

const ler = async (db: Db, id: string): Promise<Conta> => tratarConta(await contaPorId(db, id));

export async function alterar(db: Db, id: string, m: { nome?: string; morada?: MoradaEntrada }): Promise<Conta> {
  await confirmarConcelho(db, m.morada);
  await atualizarConta(db, id, m.nome, m.morada);
  return ler(db, id);
}

/** Fechar a loja não tem volta: com equipa, tem de ser pedido de propósito. Depois de ela sair do banco, acabam as ligações e os ficheiros do chat. */
async function fecharLojaDe({ db, avisos, ficheiros }: ContextoContas, { id, loja, tipo }: Conta, confirmado: boolean, fechar: () => Promise<void>) {
  if (!loja || tipo !== 'lojista') return fechar();
  const equipa = await equipaDa(db, loja.id);
  if (equipa.length && !confirmado) throw new ErroApi(409, 'LOJA_COM_EQUIPA', 'A loja tem colaboradores. Se continuar, a loja e o chat são eliminados.');
  await fechar();
  for (const c of [id, ...equipa]) avisos.fecharConta(c);
  await ficheiros.apagarLoja(loja.id);
}

export async function mudarTipo(ctx: ContextoContas, conta: Conta, t: MudancaTipo): Promise<Conta> {
  const { db } = ctx, { id } = conta;
  if (t.tipo === 'particular') {
    await fecharLojaDe(ctx, conta, t.fecharLoja === true, () => passarAParticular(db, id));
    return ler(db, id);
  }
  // Quem já tem loja está a mudar os dados dela.
  if (conta.loja && !pode(conta.tipo, 'loja:editar')) throw new ErroApi(403, 'SEM_PERMISSAO', 'Só o responsável pode alterar os dados da loja.');
  if (!conta.loja) await exigirSemPedidos(db, id);
  await atualizarStand(db, id, t).catch(e => {
    if (e?.code !== '23505') throw e;
    throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'nif', mensagem: 'Já existe uma conta com este NIF.' }]);
  });
  await criarLoja(db, id);
  return ler(db, id);
}

export async function apagar(ctx: ContextoContas, conta: Conta, fecharLoja: boolean) {
  const ficheiros = await ficheirosDoCliente(ctx.db, conta.id);
  await fecharLojaDe(ctx, conta, fecharLoja, () => emTransacao(ctx.db, async t => { await apagarRastoDosPedidos(t, conta.id); await apagarSoltosDe(t, conta.id); await apagarConta(t, conta.id); }));
  for (const f of ficheiros) await ctx.ficheiros.apagar(f.loja, f.id);
  ctx.avisos.fecharConta(conta.id);
}
export const concelhos = (db: Db) => listarConcelhos(db);
