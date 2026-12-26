import { TERMOS_VERSAO } from '../config/conta.ts';
import { tratarConta } from '../hooks/conta.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { existeConcelho, listarConcelhos } from '../models/concelho.model.ts';
import { apagarConta, atualizarConta, atualizarTipo, contaPorEmail, contaPorId, nifEmUso } from '../models/conta.model.ts';
import type { Conta, Disponibilidade, MoradaEntrada, MudancaTipo } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { pedirCodigo } from './sessao.service.ts';

async function confirmarConcelho(db: Db, m?: MoradaEntrada) {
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

export async function mudarTipo(db: Db, id: string, t: MudancaTipo): Promise<Conta> {
  // É o índice único que decide, para dois pedidos ao mesmo tempo não ficarem com o mesmo NIF.
  await atualizarTipo(db, id, t).catch(e => {
    if (e?.code !== '23505') throw e;
    throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'nif', mensagem: 'Já existe uma conta com este NIF.' }]);
  });
  return ler(db, id);
}

export const apagar = (db: Db, id: string) => apagarConta(db, id);
export const concelhos = (db: Db) => listarConcelhos(db);
