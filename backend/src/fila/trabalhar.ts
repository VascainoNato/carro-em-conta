import type { PgBoss } from 'pg-boss';
import { criarEnvio, type OpcoesEnvio } from '../services/envio.service.ts';
import { limparAnexos } from '../services/chat.service.ts';
import { limparExpirados } from '../services/sessao.service.ts';
import type { Ficheiros } from '../types/chat.types.ts';
import type { PedidoPdf } from '../types/fila.types.ts';
import { LIMPEZA, PDF, pedirPdf } from './fila.ts';

/** Quantos PDF se fazem ao mesmo tempo neste processo. O site também só desenha três de cada vez. */
const AO_MESMO_TEMPO = 3;

/** Começa a tratar do que está na fila. Pode haver vários processos: cada trabalho só vai para um. */
export async function trabalhar(boss: PgBoss, { ficheiros, ...o }: OpcoesEnvio & { ficheiros: Ficheiros }, /** Segundos entre idas à fila. */ ritmo = 2) {
  const enviar = criarEnvio(o);
  await boss.work<PedidoPdf, unknown, { includeMetadata: true; localConcurrency: number; pollingIntervalSeconds: number }>(PDF, { includeMetadata: true, localConcurrency: AO_MESMO_TEMPO, pollingIntervalSeconds: ritmo }, async ([t]) => {
    if (!t) return;
    const { consulta } = t.data, r = await enviar(consulta, { primeira: t.retryCount === 0, ultima: t.retryCount >= t.retryLimit });
    // A pessoa ainda está a mexer nos valores.
    if (r.falta) await pedirPdf(boss, o.db, consulta, r.falta);
  });
  await boss.work(LIMPEZA, { pollingIntervalSeconds: 30 }, async () => { await limparExpirados(o.db); await limparAnexos(o.db, ficheiros); });
  await boss.schedule(LIMPEZA, '*/10 * * * *');
}
