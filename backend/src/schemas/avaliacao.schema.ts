import { z } from 'zod';
import { intervalosCertos, semLimitesVazios, semMisturar, valorOuIntervalo } from './intervalo.schema.ts';
import { linkSchema } from './anuncioColado.schema.ts';
import { camposFiltro, concelhoSchema } from './mercado.schema.ts';

/** Aceita cêntimos. */
const euros = z.number().min(0).max(5_000_000), preco = euros.positive();
const ano = z.number().int().min(1950).max(2039), km = z.number().int().min(0).max(2_000_000);

const campos = {
  marca: camposFiltro.marca,
  /** A null são todos os modelos da marca. Tem de vir escrito, para um campo esquecido não alargar a pesquisa. */
  modelo: z.string().trim().min(1).max(60).nullable(),
  combustivel: camposFiltro.combustivel, caixa: camposFiltro.caixa,
  operacao: z.enum(['comprar', 'vender']),
  ano: ano.nullable().default(null), anoMin: ano.nullish(), anoMax: ano.nullish(),
  km: km.nullable().default(null), kmMin: km.nullish(), kmMax: km.nullish(),
  preco: preco.nullable().default(null),
  /** Ao vender, quanto se pretende receber. Ao comprar, o orçamento. */
  precoMin: preco.nullish(), precoMax: preco.nullish(),
  reparacao: euros.default(0),
};
const certo = <T extends z.ZodType<Record<string, unknown>>>(esquema: T) => esquema
  .superRefine(intervalosCertos(['ano', 'km', 'preco'])).superRefine(semMisturar(['ano', 'km', 'preco']))
  .superRefine(valorOuIntervalo({ ano: 'Indique o ano.' })).transform(semLimitesVazios);

export const entradaSchema = certo(z.object(campos));
export const avaliacaoSchema = certo(z.object({ ...campos, concelho: concelhoSchema, anuncio: linkSchema.optional() }));
