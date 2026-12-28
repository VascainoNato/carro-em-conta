import { z } from 'zod';

const DESCONHECIDA = 'Esta notificação não existe.';
export const notificacaoIdSchema = z.object({ id: z.coerce.number(DESCONHECIDA).int(DESCONHECIDA).positive(DESCONHECIDA) });
/** Obrigatório: sem dizer até onde se viu, não se elimina nada. */
export const limparSchema = z.object({ ate: z.coerce.number('Indique até que aviso quer eliminar.').int('Indique até que aviso quer eliminar.').positive('Indique até que aviso quer eliminar.') });
export const lidasSchema = z.object({ ate: z.int('Indique até que aviso leu.').positive('Indique até que aviso leu.') });
