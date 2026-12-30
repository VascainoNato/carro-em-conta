import { PgBoss, type ConstructorOptions } from 'pg-boss';
import { CALCULADORA_PAUSA, RELATORIO_REPETIR_APOS, RELATORIO_TENTATIVAS } from '../config/conta.ts';
import type { Db } from '../types/db.types.ts';
import type { Fila, PedirAviso, PedidoAviso, PedidoEmail, PedidoPdf } from '../types/fila.types.ts';

export const PDF = 'pdf', AVISO = 'aviso', LIMPEZA = 'limpeza', EMAIL = 'email', GARAGEM = 'garagem', RESUMO = 'resumo';
/** Segundos até se dar por perdido um envio a meio, se o processo que o fazia acabou. */
const ABANDONADO = 120, DIA = 86_400;

/** O pg-boss guarda a fila no nosso PostgreSQL, num esquema só dele. */
export const adaptar = (db: Db): NonNullable<ConstructorOptions['db']> => ({ executeSql: (texto, valores) => db.query(texto, valores as unknown[]) });

/** "enviar" só põe trabalhos na fila; "trabalhar" também os vai buscar, repete os que falharam e corre os agendados. */
export async function criarBoss(db: Db, modo: 'preparar' | 'enviar' | 'trabalhar', opcoes: ConstructorOptions = {}): Promise<PgBoss> {
  const trabalha = modo === 'trabalhar';
  const boss = new PgBoss({ db: adaptar(db), migrate: modo === 'preparar', supervise: trabalha, schedule: trabalha, registerInstance: trabalha, ...opcoes });
  boss.on('error', e => console.error('Fila:', (e as { code?: string }).code ?? e.message));
  return boss.start();
}

/** Cria ou atualiza as filas. Corre em "npm run bd". */
export async function prepararFila(boss: PgBoss) {
  const email = { retryLimit: RELATORIO_TENTATIVAS - 1, retryDelay: RELATORIO_REPETIR_APOS, retryBackoff: true, expireInSeconds: ABANDONADO, retentionSeconds: 14 * DIA, deleteAfterSeconds: 7 * DIA };
  const limpeza = { retryLimit: 0, expireInSeconds: 600, deleteAfterSeconds: DIA };
  const garagem = { retryLimit: 2, retryDelay: 600, expireInSeconds: 3600, deleteAfterSeconds: 7 * DIA };
  // "short": à espera, só fica um trabalho por consulta. Pedir outro não acrescenta nada, porque o PDF lê sempre o que está guardado.
  if (await boss.getQueue(PDF)) await boss.updateQueue(PDF, email); else await boss.createQueue(PDF, { policy: 'short', ...email });
  if (await boss.getQueue(AVISO)) await boss.updateQueue(AVISO, email); else await boss.createQueue(AVISO, { policy: 'short', ...email });
  // Os outros emails que levam o seu tempo, um por pedido.
  if (await boss.getQueue(EMAIL)) await boss.updateQueue(EMAIL, email); else await boss.createQueue(EMAIL, { policy: 'short', ...email });
  if (await boss.getQueue(GARAGEM)) await boss.updateQueue(GARAGEM, garagem); else await boss.createQueue(GARAGEM, { policy: 'short', ...garagem });
  if (await boss.getQueue(RESUMO)) await boss.updateQueue(RESUMO, garagem); else await boss.createQueue(RESUMO, { policy: 'short', ...garagem });
  if (await boss.getQueue(LIMPEZA)) await boss.updateQueue(LIMPEZA, limpeza); else await boss.createQueue(LIMPEZA, { policy: 'short', ...limpeza });
}

/** Na calculadora cada valor refaz as contas: espera que a pessoa pare. */
export const pedirPdf = (boss: PgBoss, db: Db, consulta: string, espera: number) =>
  boss.send(PDF, { consulta } satisfies PedidoPdf, { singletonKey: consulta, startAfter: espera, db: adaptar(db) });

const pedirAviso = (boss: PgBoss): PedirAviso => async (t, notificacao, semPressa) => { await boss.send(AVISO, { notificacao } satisfies PedidoAviso, { priority: semPressa ? -1 : 0, singletonKey: String(notificacao), db: adaptar(t) }); };
/** Para quem já está a trabalhar na fila e também cria avisos. */
export const filaDe = (boss: PgBoss): Pick<Fila, 'abrirAvisos'> => ({ abrirAvisos: async () => pedirAviso(boss) });

/** A fila como a API a usa. Só se liga ao primeiro pedido, e volta a tentar se falhar. */
export function criarFila(db: Db, ligar = () => criarBoss(db, 'enviar')): Fila & { fechar(): Promise<void> } {
  let boss: Promise<PgBoss> | null = null;
  const obter = () => (boss ??= ligar().catch(e => { boss = null; throw e; }));
  return {
    abrir: async () => { const b = await obter(); return async (t, c) => { await pedirPdf(b, t, c.id, c.tipo === 'calculadora' ? CALCULADORA_PAUSA : 0); }; },
    abrirAvisos: async () => pedirAviso(await obter()),
    abrirEmails: async () => { const b = await obter(); return async (t, pedido) => { await b.send(EMAIL, pedido satisfies PedidoEmail, { singletonKey: `${pedido.tipo}:${pedido.id}`, db: adaptar(t) }); }; },
    fechar: async () => { await (await boss?.catch(() => null))?.stop({ graceful: false }); },
  };
}
