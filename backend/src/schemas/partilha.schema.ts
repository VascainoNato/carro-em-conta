import { z } from 'zod';
import { paginacao } from './pagina.schema.ts';

const codigo = z.string().regex(/^[0-9a-f]{32}$/, 'O código do link não é válido.');
export const partilhaSchema = z.object({ codigo, titulo: z.string().trim().min(1).max(200), consulta: z.uuid().optional() });
export const linksSchema = z.object(paginacao(10));
export const linkIdSchema = z.object({ id: z.uuid('Este link já não existe.') });
export const ativasSchema = z.object({ codigos: z.array(codigo).min(1).max(500) });
