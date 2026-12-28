import { z } from 'zod';
import { intervalosCertos, semMisturar } from './intervalo.schema.ts';
import { paginacao } from './pagina.schema.ts';

const texto = z.string().trim().min(1).max(60);
const ano = z.coerce.number().int().min(1950).max(2039);
const km = z.coerce.number().int().min(0).max(2_000_000);

/** Código oficial, de GET /api/concelhos. Serve só para ordenar por distância. */
export const concelhoSchema = z.string().regex(/^\d{4}$/, 'Escolha o concelho.').nullish();

const campos = z.object({
  marca: texto,
  /** Sem modelo, são todos os da marca. */
  modelo: texto.nullish().transform(m => m ?? null),
  ano: ano.nullish(), anoMin: ano.nullish(), anoMax: ano.nullish(),
  /** Os carros com quilómetros próximos destes. */
  km: km.nullish(),
  kmMin: km.nullish(), kmMax: km.nullish(),
  combustivel: z.enum(['diesel', 'gasolina', 'hibrido', 'eletrico', 'gpl']).nullish(),
  caixa: z.enum(['manual', 'automatica']).nullish(),
  versao: texto.toLowerCase().nullish(),
});
/** As regras entre campos vêm no fim: um esquema que já as tem não se pode estender. */
const certo = <T extends z.ZodType<Record<string, unknown>>>(esquema: T) => esquema.superRefine(intervalosCertos(['ano', 'km'])).superRefine(semMisturar(['ano', 'km']));
export const camposFiltro = campos.shape;
export const filtroSchema = certo(campos);
export const veiculosSchema = certo(campos.extend({
  concelho: concelhoSchema,
  ...paginacao(10),
}));
export const comparacaoSchema = z.object({ modelos: z.array(filtroSchema).min(1).max(3, 'Pode comparar até 3 modelos') });
export const sugestoesSchema = z.object({ q: z.string().trim().min(2).max(100) });
export const pesquisaSchema = z.object({ texto: z.string().trim().min(2, 'Escreva pelo menos 2 letras').max(100) });
