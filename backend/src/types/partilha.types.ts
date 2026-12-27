/** Um link criado por quem tem conta. O código não se guarda: só quem recebeu o link o tem. */
export interface LinkPartilhado { id: string; titulo: string; criadaEm: string; expiraEm: string }
/** "suspensos": a consulta está cancelada. Não abrem, mas voltam se ela for reativada: o ficheiro não se apaga. */
export interface EstadoLinks { ativos: string[]; suspensos: string[] }
