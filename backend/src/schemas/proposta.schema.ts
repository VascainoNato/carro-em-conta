import { z } from 'zod';
import { VALIDADE_MAXIMA } from '../config/propostas.ts';
import { emailSchema } from './conta.schema.ts';

const euros = z.number('Indique o preço.').positive('Indique um valor acima de zero.').max(5_000_000, 'O valor é demasiado alto.');
const prazo = `Indique entre 1 e ${VALIDADE_MAXIMA} dias.`;
export const propostaSchema = z.object({
  cliente: z.string('Indique o nome do cliente.').trim().min(1, 'Indique o nome do cliente.').max(80, 'Use até 80 caracteres.'),
  email: emailSchema.nullable().default(null),
  precoDe: euros.nullable().default(null), preco: euros,
  dias: z.number(prazo).int(prazo).min(1, prazo).max(VALIDADE_MAXIMA, prazo),
  mensagem: z.string().trim().max(1000, 'Use até 1000 caracteres.').nullable().default(null).transform(t => t || null),
}).refine(p => p.precoDe === null || p.precoDe < p.preco, { path: ['preco'], error: 'Indique um valor acima do primeiro.' });
export const propostaIdSchema = z.object({ id: z.uuid('Esta consulta já não existe.'), proposta: z.uuid('Esta proposta já não existe.') });
export const codigoSchema = z.object({ codigo: z.string().regex(/^[0-9a-f]{32}$/, 'O código da proposta não é válido.') });
