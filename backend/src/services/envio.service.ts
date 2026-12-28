import { CALCULADORA_PAUSA, RELATORIOS_POR_HORA } from '../config/conta.ts';
import { criarBilhete } from '../hooks/bilhete.hook.ts';
import { emailRelatorio } from '../hooks/email.hook.ts';
import { consultaPorEnviar, registarEnvio } from '../models/envio.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Correio } from '../types/email.types.ts';
import type { Relatorios } from '../types/relatorio.types.ts';

export interface OpcoesEnvio { db: Db; correio: Correio; relatorios: Relatorios; segredo: string; /** Segundos. */ pausa?: number }
interface Vez { primeira: boolean; ultima: boolean }

/** Envia o PDF de uma consulta para o email da conta, com o que está guardado nesse momento. Se lançar um erro, a fila tenta outra vez. */
export function criarEnvio({ db, correio, relatorios, segredo, pausa = CALCULADORA_PAUSA }: OpcoesEnvio) {
  return async (id: string, { primeira, ultima }: Vez): Promise<{ /** Segundos a esperar antes de pedir outra vez. */ falta?: number }> => {
    const c = await consultaPorEnviar(db, id);
    if (!c) return {}; // Cancelada, apagada com a conta, ou de alguém que ficou sem acesso.
    if (c.calculadora && c.parada < pausa) return { falta: Math.max(1, Math.ceil(pausa - c.parada)) };
    // Só conta à primeira: repetir por causa de uma falha não gasta o limite.
    if (primeira && !(await registarEnvio(db, c.conta, RELATORIOS_POR_HORA))) {
      console.error(`PDF da consulta ${c.numero} não enviado: a conta passou o limite por hora.`);
      return {};
    }
    try {
      const r = await relatorios.criar(id, { bilhete: criarBilhete(segredo, { consulta: id, conta: c.conta }) });
      if (r) await correio.enviar({ para: c.email, ...emailRelatorio({ ...r, numero: c.numero }), anexos: [{ nome: r.nome, tipo: 'application/pdf', dados: r.dados }] });
    } catch (e: any) {
      const codigo = e?.code ?? 'desconhecida', recusado = e?.responseCode >= 500;
      console.error(`Falha ao enviar o PDF da consulta ${c.numero}${recusado || ultima ? ', sem mais tentativas' : ''}:`, codigo, e?.responseCode ?? '');
      // A partir de 500, o serviço de email recusou de vez. O erro pode trazer o email, por isso para a fila só segue o código dele.
      // eslint-disable-next-line preserve-caught-error -- a causa traz o email da pessoa, e a fila guarda o erro no banco
      if (!recusado) throw new Error(`${c.numero}: ${codigo}`);
    }
    return {};
  };
}
