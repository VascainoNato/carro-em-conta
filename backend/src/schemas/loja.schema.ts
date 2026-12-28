import { z } from 'zod';
import { DIAS_NO_QUADRO } from '../config/processos.ts';
import { contaSchema } from './conta.schema.ts';
import { paginacao } from './pagina.schema.ts';

const token = z.string().regex(/^[\w-]{43}$/, 'O link do convite está incompleto. Abra-o novamente a partir do email.');

const funcao = z.enum(['vendedor', 'gerente'], 'Escolha vendedor ou gerente.');
export const conviteSchema = contaSchema.pick({ email: true }).extend({ funcao: funcao.default('vendedor') });
export const conviteIdSchema = z.object({ id: z.uuid('Este convite já não existe.') });
export const colaboradorIdSchema = z.object({ id: z.uuid('Este colaborador não existe.') });
export const acessoSchema = z.object({ ativo: z.boolean('Escolha se a pessoa tem acesso.') });
export const funcaoSchema = z.object({ funcao });
/** Sem valor, a pessoa deixa de ter limite. */
export const limiteSchema = z.object({ limite: z.number('Indique um valor.').positive('Indique um valor acima de zero.').max(5_000_000, 'O valor é demasiado alto.').nullable() });
export const consultasLojaSchema = z.object({ colaborador: z.uuid('Este colaborador não existe.').optional(), ...paginacao(20) });
export const desempenhoSchema = z.object({ pessoa: z.uuid('Este colaborador não existe.').optional(), dias: z.coerce.number().int().min(1).max(366).default(DIAS_NO_QUADRO) });
export const tokenSchema = z.object({ token });
/** Os mesmos dados de criar conta. O email não se escreve: é o do convite. */
export const aceitarSchema = contaSchema.omit({ email: true }).extend({ token });
