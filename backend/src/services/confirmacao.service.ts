import { emailAvisoCriado, emailNaGaragem } from '../hooks/email.hook.ts';
import { viaturaPorConfirmar } from '../models/viatura.model.ts';
import { avisoPorConfirmar } from '../models/zona.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Correio, Email } from '../types/email.types.ts';
import type { Fila, PedidoEmail } from '../types/fila.types.ts';

type Confirmacao = Exclude<PedidoEmail, { tipo: 'proposta' }>;
/** O que é preciso para guardar e, a seguir, pedir o email. */
export type ContextoEmails = { db: Db; fila: Pick<Fila, 'abrirEmails'> };

/** Pede o email que confirma o que a pessoa acabou de guardar. Já está guardado: se a fila falhar, segue sem email. */
export async function confirmar({ db, fila }: ContextoEmails, pedido: Confirmacao) {
  try { await (await fila.abrirEmails())(db, pedido); } catch (e: any) { console.error(`Falha ao pedir o email (${pedido.tipo}):`, e?.code ?? 'desconhecida'); }
}

async function montar(db: Db, p: Confirmacao, siteUrl: string): Promise<(Email & { para: string }) | null> {
  if (p.tipo === 'aviso-criado') { const a = await avisoPorConfirmar(db, p.id); return a && { para: a.email, ...emailAvisoCriado(a.aviso, siteUrl) }; }
  const v = await viaturaPorConfirmar(db, p.id, p.conta);
  return v && { para: v.email, ...emailNaGaragem(v.viatura, v.loja, siteUrl) };
}
/** Envia-o, com os dados desse momento. Se lançar um erro, a fila tenta outra vez. */
export const criarEnvioConfirmacao = ({ db, correio, siteUrl }: { db: Db; correio: Correio; siteUrl: string }) => async (p: Confirmacao, ultima: boolean) => {
  const email = await montar(db, p, siteUrl);
  if (!email) return;
  try { await correio.enviar(email); } catch (e: any) {
    const codigo = e?.code ?? 'desconhecida', recusado = e?.responseCode >= 500;
    console.error(`Falha ao enviar o email (${p.tipo} ${p.id})${recusado || ultima ? ', sem mais tentativas' : ''}:`, codigo, e?.responseCode ?? '');
    // eslint-disable-next-line preserve-caught-error -- a causa traz o email da pessoa, e a fila guarda o erro no banco
    if (!recusado) throw new Error(`${p.tipo} ${p.id}: ${codigo}`);
  }
};
