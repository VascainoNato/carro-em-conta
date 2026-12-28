import type { PgBoss } from 'pg-boss';
import { criarEnvio, type OpcoesEnvio } from '../services/envio.service.ts';
import { limparAnexos } from '../services/chat.service.ts';
import { criarEnvioConfirmacao } from '../services/confirmacao.service.ts';
import { criarEnvioAviso } from '../services/notificacao.service.ts';
import { criarEnvioProposta } from '../services/proposta.service.ts';
import { limparExpirados } from '../services/sessao.service.ts';
import { tratarAvisos, tratarResumos } from '../services/zona.service.ts';
import { tratarGaragens } from '../services/garagem.service.ts';
import type { Avisos, Ficheiros } from '../types/chat.types.ts';
import type { PedidoAviso, PedidoEmail, PedidoPdf } from '../types/fila.types.ts';
import { AVISO, EMAIL, filaDe, GARAGEM, LIMPEZA, PDF, pedirPdf, RESUMO } from './fila.ts';

/** Quantos PDF se fazem ao mesmo tempo neste processo. O site também só desenha três de cada vez. */
const AO_MESMO_TEMPO = 3;

const SEM_AVISOS: Pick<Avisos, 'enviar'> = { enviar: () => {} };

/** Começa a tratar do que está na fila. Pode haver vários processos: cada trabalho só vai para um. */
export async function trabalhar(boss: PgBoss, { ficheiros, siteUrl, avisos = SEM_AVISOS, ...o }: OpcoesEnvio & { ficheiros: Ficheiros; siteUrl: string; /** Para quem está com o site aberto. Só existe no processo da API. */ avisos?: Pick<Avisos, 'enviar'> }, /** Segundos entre idas à fila. */ ritmo = 2) {
  const enviar = criarEnvio(o), enviarAviso = criarEnvioAviso({ ...o, siteUrl }), enviarProposta = criarEnvioProposta({ ...o, siteUrl }), enviarConfirmacao = criarEnvioConfirmacao({ ...o, siteUrl });
  const enviarEmail: { [T in PedidoEmail['tipo']]: (pedido: Extract<PedidoEmail, { tipo: T }>, ultima: boolean) => Promise<void> } = { proposta: ({ id }, ultima) => enviarProposta(id, ultima), 'aviso-criado': enviarConfirmacao, 'na-garagem': enviarConfirmacao };
  await boss.work<PedidoPdf, unknown, { includeMetadata: true; localConcurrency: number; pollingIntervalSeconds: number }>(PDF, { includeMetadata: true, localConcurrency: AO_MESMO_TEMPO, pollingIntervalSeconds: ritmo }, async ([t]) => {
    if (!t) return;
    const { consulta } = t.data, r = await enviar(consulta, { primeira: t.retryCount === 0, ultima: t.retryCount >= t.retryLimit });
    // A pessoa ainda está a mexer nos valores.
    if (r.falta) await pedirPdf(boss, o.db, consulta, r.falta);
  });
  await boss.work<PedidoAviso, unknown, { includeMetadata: true; pollingIntervalSeconds: number }>(AVISO, { includeMetadata: true, pollingIntervalSeconds: ritmo }, async ([t]) => { if (t) await enviarAviso(t.data.notificacao, t.retryCount >= t.retryLimit); });
  await boss.work<PedidoEmail, unknown, { includeMetadata: true; pollingIntervalSeconds: number }>(EMAIL, { includeMetadata: true, pollingIntervalSeconds: ritmo }, async ([t]) => { if (t) await (enviarEmail[t.data.tipo] as (p: PedidoEmail, ultima: boolean) => Promise<void>)(t.data, t.retryCount >= t.retryLimit); });
  await boss.work(LIMPEZA, { pollingIntervalSeconds: 30 }, async () => { await limparExpirados(o.db); await limparAnexos(o.db, ficheiros); });
  await boss.schedule(LIMPEZA, '*/10 * * * *');
  const ctx = { db: o.db, fila: filaDe(boss), avisos };
  await boss.work(GARAGEM, { pollingIntervalSeconds: 30 }, async () => { await tratarGaragens(ctx); await tratarAvisos(ctx); });
  // Depois da recolha da noite, para o valor já ser o de hoje.
  await boss.schedule(GARAGEM, '0 9 * * *', null, { tz: 'Europe/Lisbon' });
  await boss.work(RESUMO, { pollingIntervalSeconds: 30 }, async () => { await tratarResumos(ctx); });
  await boss.schedule(RESUMO, '0 8 * * 1', null, { tz: 'Europe/Lisbon' });
}
