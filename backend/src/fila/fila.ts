import { PgBoss, type ConstructorOptions } from 'pg-boss';
import { CALCULADORA_PAUSA, RELATORIO_REPETIR_APOS, RELATORIO_TENTATIVAS } from '../config/conta.ts';
import type { Db } from '../types/db.types.ts';
import type { Fila, PedidoPdf } from '../types/fila.types.ts';

export const PDF = 'pdf', LIMPEZA = 'limpeza';
/** Segundos até se dar por perdido um PDF a meio, se o processo que o fazia acabou. */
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
  const pdf = { retryLimit: RELATORIO_TENTATIVAS - 1, retryDelay: RELATORIO_REPETIR_APOS, retryBackoff: true, expireInSeconds: ABANDONADO, retentionSeconds: 14 * DIA, deleteAfterSeconds: 7 * DIA };
  const limpeza = { retryLimit: 0, expireInSeconds: 600, deleteAfterSeconds: DIA };
  // "short": à espera, só fica um trabalho por consulta. Pedir outro não acrescenta nada, porque o PDF lê sempre o que está guardado.
  if (await boss.getQueue(PDF)) await boss.updateQueue(PDF, pdf); else await boss.createQueue(PDF, { policy: 'short', ...pdf });
  if (await boss.getQueue(LIMPEZA)) await boss.updateQueue(LIMPEZA, limpeza); else await boss.createQueue(LIMPEZA, { policy: 'short', ...limpeza });
}

/** Na calculadora cada valor refaz as contas: espera que a pessoa pare. */
export const pedirPdf = (boss: PgBoss, db: Db, consulta: string, espera: number) =>
  boss.send(PDF, { consulta } satisfies PedidoPdf, { singletonKey: consulta, startAfter: espera, db: adaptar(db) });

/** A fila como a API a usa. Só se liga ao primeiro pedido, e volta a tentar se falhar. */
export function criarFila(db: Db, ligar = () => criarBoss(db, 'enviar')): Fila & { fechar(): Promise<void> } {
  let boss: Promise<PgBoss> | null = null;
  const obter = () => (boss ??= ligar().catch(e => { boss = null; throw e; }));
  return {
    abrir: async () => { const b = await obter(); return async (t, c) => { await pedirPdf(b, t, c.id, c.tipo === 'calculadora' ? CALCULADORA_PAUSA : 0); }; },
    fechar: async () => { await (await boss?.catch(() => null))?.stop({ graceful: false }); },
  };
}
