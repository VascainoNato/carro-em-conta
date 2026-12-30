import { z } from 'zod';
import { hoje, somarDias } from '../config/datas.ts';
import { ESCALOES_IUC } from '../types/lembrete.types.ts';

const data = z.iso.date('Indique uma data completa.');
/** Um prazo que ainda não chegou. Cinco anos chegam para um carro novo, que só vai à inspeção aos quatro. */
const futura = data.refine(d => d >= hoje(), 'Indique uma data a partir de hoje.').refine(d => d <= somarDias(hoje(), 5 * 365), 'Indique uma data mais próxima.');
export const lembretesSchema = z.object({
  iuc: z.enum(ESCALOES_IUC, 'Escolha quanto paga de IUC por ano.').nullable().default(null),
  inspecao: z.object({
    matricula: data.refine(d => d <= hoje(), 'Indique uma data até hoje.').refine(d => d >= '1950-01-01', 'Indique uma data mais recente.').nullable().default(null),
    data: futura.nullable().default(null),
  }).refine(i => i.matricula || i.data, { path: ['matricula'], error: 'Indique a data da matrícula ou a da próxima inspeção.' }).nullable().default(null),
  seguro: futura.nullable().default(null),
});
