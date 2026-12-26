import { encontrarConcelho, nomeLocalidade } from '../hooks/morada.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { gravarCodigoPostal, lerCodigoPostal } from '../models/codigoPostal.model.ts';
import { listarConcelhos } from '../models/concelho.model.ts';
import type { Db } from '../types/db.types.ts';
import type { MoradaPostal, Moradas } from '../types/morada.types.ts';

const naoEncontrado = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Não encontrámos este código postal. Escreva a morada.');

/** Procura primeiro no nosso banco e só depois na fonte externa. */
export async function procurarCodigoPostal(db: Db, moradas: Moradas, codigo: string): Promise<MoradaPostal> {
  const guardada = await lerCodigoPostal(db, codigo);
  if (guardada) return guardada;
  const externa = await moradas.procurar(codigo).catch(e => {
    console.error('Procura de código postal falhou:', e?.name ?? 'erro', e?.name === 'Error' ? e.message : '');
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', 'Não foi possível procurar a morada. Escreva-a, por favor.');
  });
  const concelho = externa && encontrarConcelho(externa, await listarConcelhos(db));
  if (!concelho) throw naoEncontrado();
  const morada: MoradaPostal = { codigoPostal: codigo, localidade: nomeLocalidade(externa.localidade, concelho), concelho, ruas: externa.ruas };
  await gravarCodigoPostal(db, morada);
  return morada;
}
