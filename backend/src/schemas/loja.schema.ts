import { z } from 'zod';
import { contaSchema } from './conta.schema.ts';
import { paginacao } from './pagina.schema.ts';

const token = z.string().regex(/^[\w-]{43}$/, 'O link do convite está incompleto. Abra-o novamente a partir do email.');

export const conviteSchema = contaSchema.pick({ email: true });
export const conviteIdSchema = z.object({ id: z.uuid('Este convite já não existe.') });
export const colaboradorIdSchema = z.object({ id: z.uuid('Este colaborador não existe.') });
export const acessoSchema = z.object({ ativo: z.boolean('Escolha se a pessoa tem acesso.') });
export const consultasLojaSchema = z.object({ colaborador: z.uuid('Este colaborador não existe.').optional(), ...paginacao(20) });
export const tokenSchema = z.object({ token });
/** Os mesmos dados de criar conta. O email não se escreve: é o do convite. */
export const aceitarSchema = contaSchema.omit({ email: true }).extend({ token });
