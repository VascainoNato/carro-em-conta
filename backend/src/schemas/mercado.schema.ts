import { z } from 'zod';

const texto = z.string().trim().min(1).max(60);
const km = z.coerce.number().int().min(0).max(2_000_000);

/** Código oficial, de GET /api/concelhos. Serve só para ordenar por distância. */
export const concelhoSchema = z.string().regex(/^\d{4}$/, 'Escolha o concelho.').nullish();

export const filtroSchema = z.object({
  marca: texto, modelo: texto,
  ano: z.coerce.number().int().min(1950).max(2039).nullish(),
  kmMin: km.nullish(), kmMax: km.nullish(),
  combustivel: z.enum(['diesel', 'gasolina', 'hibrido', 'eletrico', 'gpl']).nullish(),
  caixa: z.enum(['manual', 'automatica']).nullish(),
  versao: texto.toLowerCase().nullish(),
});
export const veiculosSchema = filtroSchema.extend({
  concelho: concelhoSchema,
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
  porPagina: z.coerce.number().int().min(1).max(50).default(10),
});
export const comparacaoSchema = z.object({ modelos: z.array(filtroSchema).min(1).max(3, 'Pode comparar até 3 modelos') });
export const sugestoesSchema = z.object({ q: z.string().trim().min(2).max(100) });
export const pesquisaSchema = z.object({ texto: z.string().trim().min(2, 'Escreva pelo menos 2 letras').max(100) });
