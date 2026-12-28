import { NOTIFICACOES_NO_SINO } from '../config/conta.ts';
import { emTransacao } from '../config/bd.ts';
import { emailAviso } from '../hooks/email.hook.ts';
import { contarPorLer, eliminarNotificacao, eliminarNotificacoesAte, gravarAvisoMensagem, gravarNotificacoes, listarNotificacoes, marcarLidas, notificacaoPorEnviar } from '../models/notificacao.model.ts';
import type { Avisos } from '../types/chat.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Correio } from '../types/email.types.ts';
import type { Fila } from '../types/fila.types.ts';
import type { ComAvisos, NovoAviso, Notificacao } from '../types/notificacao.types.ts';

/** O que é preciso para gravar e avisar. */
export type ContextoAvisos = { db: Db; fila: Pick<Fila, 'abrirAvisos'>; avisos: Pick<Avisos, 'enviar'> };

/**
 * Faz tudo numa transação: se o que se pediu não ficar gravado, também ninguém é avisado. Quem está ligado só sabe depois de gravado.
 * "email" diz se algum aviso segue por email. A fila abre-se antes, porque precisa de outra ligação ao banco.
 */
export async function comAvisos<T>({ db, fila, avisos }: ContextoAvisos, { email }: { email: boolean }, fazer: ComAvisos<T>): Promise<T> {
  const pedirEmail = email ? await fila.abrirAvisos() : null, feitos: NovoAviso[] = [];
  const r = await emTransacao(db, t => fazer(t, async a => {
    const ids = await gravarNotificacoes(t, a);
    if (a.email) for (const id of ids) await pedirEmail!(t, id);
    feitos.push(a);
  }));
  for (const { para, tipo } of feitos) avisos.enviar(para, { tipo: 'notificacao', assunto: tipo });
  return r;
}

export async function noSino(db: Db, contaId: string): Promise<{ notificacoes: Notificacao[]; porLer: number }> {
  const [notificacoes, porLer] = await Promise.all([listarNotificacoes(db, contaId, NOTIFICACOES_NO_SINO), contarPorLer(db, contaId)]);
  return { notificacoes, porLer };
}

export async function lerAte(db: Db, contaId: string, ate: number): Promise<null> {
  await marcarLidas(db, contaId, ate);
  return null;
}

export async function eliminar(db: Db, contaId: string, id: number): Promise<null> {
  await eliminarNotificacao(db, contaId, id);
  return null;
}
/** Os que chegaram depois do último que se viu ficam. */
export async function eliminarAte(db: Db, contaId: string, ate: number): Promise<null> {
  await eliminarNotificacoesAte(db, contaId, ate);
  return null;
}

/** Uma mensagem nova no chat. Ela já está gravada: se o aviso falhar, segue na mesma. */
export async function avisarMensagem({ db, avisos }: Pick<ContextoAvisos, 'db' | 'avisos'>, m: { loja: string; autor: string; conversa: string }) {
  try {
    const para = await emTransacao(db, t => gravarAvisoMensagem(t, m));
    if (para.length) avisos.enviar(para, { tipo: 'notificacao', assunto: 'mensagem', conversa: m.conversa });
  } catch (e: any) { console.error('Falha ao avisar de uma mensagem:', e?.code ?? 'desconhecida'); }
}

/** Envia um aviso por email. Se lançar um erro, a fila tenta outra vez. */
export const criarEnvioAviso = ({ db, correio, siteUrl }: { db: Db; correio: Correio; siteUrl: string }) => async (id: number, ultima: boolean) => {
  const n = await notificacaoPorEnviar(db, id), email = n && emailAviso(n.aviso, siteUrl);
  if (!email) return;
  try {
    // A resposta da loja vai logo para o cliente.
    await correio.enviar({ para: n.email, ...(n.aviso.tipo === 'pedido-cliente' && { responderPara: n.aviso.dados.contacto }), ...email });
  } catch (e: any) {
    const codigo = e?.code ?? 'desconhecida', recusado = e?.responseCode >= 500;
    console.error(`Falha ao enviar o aviso ${id}${recusado || ultima ? ', sem mais tentativas' : ''}:`, codigo, e?.responseCode ?? '');
    // eslint-disable-next-line preserve-caught-error -- a causa traz o email da pessoa, e a fila guarda o erro no banco
    if (!recusado) throw new Error(`aviso ${id}: ${codigo}`);
  }
};
