import { z } from 'zod';
import { ANO_MAXIMO, ANO_MINIMO } from '../config/regras.ts';
import { JANELAS, ZONAS } from '../config/zona.ts';
import { intervalosCertos, semLimitesVazios } from './intervalo.schema.ts';
import { camposFiltro } from './mercado.schema.ts';
import type { FiltroZona } from '../types/zona.types.ts';

const ano = z.number('Indique um ano.').int().min(ANO_MINIMO, `Indique um ano a partir de ${ANO_MINIMO}.`).max(ANO_MAXIMO, 'Este ano ainda não chegou.').nullable().default(null);
/** "distrito" é o do stand. Os outros são os nomes de config/zona.ts. */
const onde = z.enum(['distrito', 'continente', ...ZONAS], 'Escolha a zona.').default('distrito');
const euros = z.coerce.number('Indique um valor.').positive('Indique um valor acima de zero.').max(5_000_000, 'O valor é demasiado alto.').optional();
const { marca, modelo, combustivel, caixa, anoMin, anoMax, kmMin, kmMax } = camposFiltro;
export const zonaSchema = z.object({ zona: onde, dias: z.coerce.number().pipe(z.literal([...JANELAS], 'Escolha 30 ou 90 dias.')).default(30),
  marca: marca.optional(), modelo, combustivel, caixa, anoMin, anoMax, kmMin, kmMax, precoMin: euros, precoMax: euros,
}).superRefine(intervalosCertos(['ano', 'km', 'preco'])).refine(f => !f.modelo || f.marca, { path: ['marca'], error: 'Escolha a marca.' })
  .transform(({ zona, dias, ...filtro }) => ({ zona, dias, filtro: Object.fromEntries(Object.entries(semLimitesVazios(filtro)).filter(([, v]) => v != null)) as FiltroZona }));
export const avisoSchema = z.object({
  zona: onde, marca: camposFiltro.marca, modelo: z.string().trim().min(1).max(60).nullable().default(null), anoMin: ano, anoMax: ano,
  kmMax: z.number('Indique os quilómetros.').int().min(0).max(2_000_000, 'O valor é demasiado alto.').nullable().default(null),
  precoMax: z.number('Indique um valor.').int('Indique um valor sem cêntimos.').positive('Indique um valor acima de zero.').max(5_000_000, 'O valor é demasiado alto.').nullable().default(null),
  combustivel: camposFiltro.combustivel.transform(c => c ?? null), caixa: camposFiltro.caixa.transform(c => c ?? null),
}).refine(a => a.anoMin === null || a.anoMax === null || a.anoMin <= a.anoMax, { path: ['anoMax'], error: 'Indique um ano igual ou posterior ao primeiro.' });
export const avisoIdSchema = z.object({ id: z.uuid('Este aviso já não existe.') });
