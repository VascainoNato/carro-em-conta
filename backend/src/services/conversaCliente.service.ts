import { abrirConversa, acertarPessoas, conversaDe, gravarMensagem, gravarProposta, propostaEmVigor } from '../models/conversaCliente.model.ts';
import type { Avisos } from '../types/chat.types.ts';
import type { Db } from '../types/db.types.ts';

/** Uma conversa que mudou, e quem tem de a pedir outra vez. */
export interface Mexida { conversa: string; pessoas: string[] }
/** Quando a loja não escreveu nada com a proposta. */
const TEXTO = 'Enviei-lhe uma proposta.';

/** O particular quis falar: a conversa abre com a proposta, com a mensagem que a loja lhe juntou, e a seguir vem o que ele escreveu. */
export async function comecarConversa(t: Db, atendimento: string, { conta, mensagem }: { conta: string; mensagem: string | null }): Promise<Mexida> {
  const { id, nova } = await abrirConversa(t, atendimento), pessoas = await acertarPessoas(t, id), p = nova ? await propostaEmVigor(t, atendimento) : null;
  if (p) await gravarProposta(t, id, p.autor, p.id, p.mensagem ?? TEXTO);
  if (nova && mensagem) await gravarMensagem(t, id, conta, mensagem);
  return { conversa: id, pessoas };
}
/** Outra pessoa passou a tratar do pedido. */
export const acertarConversa = async (t: Db, conversa: string): Promise<Mexida> => ({ conversa, pessoas: await acertarPessoas(t, conversa) });
/** Uma proposta nova, com os dois já a falar. */
export async function propostaNaConversa(t: Db, atendimento: string, autor: string, proposta: string, mensagem: string | null): Promise<Mexida | null> {
  const conversa = await conversaDe(t, atendimento);
  if (!conversa) return null;
  const { pessoas } = await acertarConversa(t, conversa);
  await gravarProposta(t, conversa, autor, proposta, mensagem ?? TEXTO);
  return { conversa, pessoas };
}
/** Só depois de gravado. Quem tem o chat aberto pede a conversa e a lista outra vez. */
export function avisarConversa({ avisos }: { avisos: Pick<Avisos, 'enviar'> }, m: Mexida | null) {
  if (m) { avisos.enviar(m.pessoas, { tipo: 'conversas' }); avisos.enviar(m.pessoas, { tipo: 'consulta', conversa: m.conversa }); }
}
