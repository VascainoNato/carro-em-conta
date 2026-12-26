import { z } from 'zod';
import { camposConta, comSenhaForte } from './conta.schema.ts';

const token = z.string().regex(/^[\w-]{43}$/, 'O link do convite não está completo. Abra-o outra vez a partir do email.');

export const conviteSchema = camposConta.pick({ email: true });
export const conviteIdSchema = z.object({ id: z.uuid('Este convite já não existe.') });
export const colaboradorIdSchema = z.object({ id: z.uuid('Este colaborador não existe.') });
export const acessoSchema = z.object({ ativo: z.boolean('Escolha se a pessoa tem acesso.') });
export const consultasLojaSchema = z.object({ colaborador: z.uuid('Este colaborador não existe.').optional(), pagina: z.coerce.number().int().min(1).max(10_000).default(1) });
export const tokenSchema = z.object({ token });
/** Os mesmos dados de criar conta. O email não se escreve: é o do convite. */
export const aceitarSchema = comSenhaForte(camposConta.omit({ email: true }).extend({ token }));
