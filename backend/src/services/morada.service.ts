import { LONGE_DO_CONCELHO, PRECISAO_NO_MAPA } from '../config/local.ts';
import { localDaMorada, quilometros } from '../hooks/local.hook.ts';
import { encontrarConcelho, nomeLocalidade } from '../hooks/morada.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { centroDoConcelho, gravarCodigoPostal, gravarLocalPostal, lerCodigoPostal, lerLocalPostal } from '../models/codigoPostal.model.ts';
import { listarConcelhos } from '../models/concelho.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Local, LocalPostal } from '../types/local.types.ts';
import type { MoradaPostal, Moradas } from '../types/morada.types.ts';

const naoEncontrado = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Não encontrámos este código postal. Indique a morada.');

/** Procura primeiro no nosso banco e só depois na fonte externa. */
export async function procurarCodigoPostal(db: Db, moradas: Moradas, codigo: string): Promise<MoradaPostal> {
  const guardada = await lerCodigoPostal(db, codigo);
  if (guardada) return guardada;
  const externa = await moradas.procurar(codigo).catch(e => {
    console.error('Procura de código postal falhou:', e?.name ?? 'erro', e?.name === 'Error' ? e.message : '');
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', 'Não foi possível procurar a morada. Indique-a, por favor.');
  });
  const concelho = externa && encontrarConcelho(externa, await listarConcelhos(db));
  if (!concelho) throw naoEncontrado();
  const morada: MoradaPostal = { codigoPostal: codigo, localidade: nomeLocalidade(externa.localidade, concelho), concelho, ruas: externa.ruas };
  await gravarCodigoPostal(db, morada);
  if (externa.centro) await gravarLocalPostal(db, codigo, { centro: externa.centro, centroDe: 'postal', portas: externa.portas });
  return morada;
}

/** O centro e as portas de um código postal. Guarda-se, para não repetir o pedido. Com a fonte em baixo não se guarda nada, e tenta-se no próximo. */
async function localPostal(db: Db, moradas: Moradas, codigo: string): Promise<LocalPostal> {
  const guardado = await lerLocalPostal(db, codigo);
  if (guardado) return guardado;
  const [codigoTodo, quatro] = await Promise.allSettled([moradas.procurar(codigo), moradas.centroDe(codigo.slice(0, 4))]);
  const m = codigoTodo.status === 'fulfilled' ? codigoTodo.value : null, zona = quatro.status === 'fulfilled' ? quatro.value : null;
  const local: LocalPostal = { centro: m?.centro ?? zona, centroDe: m?.centro ? 'postal' : zona ? 'zona' : null, portas: m?.portas ?? [] };
  if (codigoTodo.status === 'fulfilled' && (m?.centro || quatro.status === 'fulfilled')) await gravarLocalPostal(db, codigo, local);
  return local;
}
/** Onde fica a morada de uma conta, para o mapa dos stands. Nunca falha: sem melhor, fica no concelho. */
export async function localDaConta(db: Db, moradas: Moradas, { rua, codigoPostal, concelho }: Conta['morada']): Promise<Local> {
  try {
    const [local, centro] = await Promise.all([localPostal(db, moradas, codigoPostal), centroDoConcelho(db, concelho.codigo)]);
    return localDaMorada(rua, local, PRECISAO_NO_MAPA, p => quilometros(p, centro) <= LONGE_DO_CONCELHO);
  } catch (e: any) { console.error('Procura do local falhou:', e?.name ?? 'erro'); return { precisao: 'concelho', ponto: null }; }
}
