import type { Avisos, Ficheiros } from './chat.types.ts';
import type { Db } from './db.types.ts';
import type { Correio } from './email.types.ts';
import type { Fila } from './fila.types.ts';
import type { Moradas } from './morada.types.ts';
import type { Relatorios } from './relatorio.types.ts';

/** O que as rotas de conta precisam. Vem de fora, para os testes usarem um correio falso. */
export interface Contas {
  correio: Correio;
  moradas: Moradas;
  relatorios: Relatorios;
  /** O que se faz à parte, sem a pessoa esperar. */
  fila: Fila;
  /** Entrega o que acontece no chat a quem está ligado. */
  avisos: Avisos;
  /** Os ficheiros do chat. */
  ficheiros: Ficheiros;
  segredo: string;
  /** Para os links dos emails. */
  siteUrl: string;
  /** Quem recebe os pedidos de recuperação de conta. */
  recuperacaoPara: string;
  /** Quem recebe os ficheiros com o stock das lojas. */
  stockPara: string;
  /** Os particulares podem partilhar consultas com stands. */
  partilhaStands: boolean;
  /** Só com https: o Safari recusa cookies Secure em http://localhost. */
  cookieSeguro: boolean;
  /** Só ligar com um proxy à frente que escreva sempre o X-Forwarded-For. Sem ele, o cliente pode inventar o IP. */
  proxyIndicaIp: boolean;
}
export type ContextoContas = Contas & { db: Db };
