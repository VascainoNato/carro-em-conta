import { z } from 'zod';
import type { FiltroMercado } from '../types/mercado.types.ts';
import { avaliacaoSchema } from './avaliacao.schema.ts';
import { comparacaoSchema } from './mercado.schema.ts';
import { simulacaoSchema } from './simulacao.schema.ts';

const { perfil, operacao, objetivo, reparacao, preco, iva, desconto, mediana } = simulacaoSchema.shape;
const entrada = avaliacaoSchema.omit({ concelho: true });
const FALTA_PRECO = 'Indique quanto pagou pelo carro';

const avaliacao = z.object({ tipo: z.literal('avaliacao'), entrada, contas: z.object({ operacao, objetivo, reparacao, preco, iva }).nullable().default(null) })
  .refine(p => p.contas?.operacao !== 'vender' || (p.entrada.operacao === 'vender' && p.contas.preco !== null), { path: ['contas', 'preco'], error: FALTA_PRECO });

const calculadora = z.object({
  tipo: z.literal('calculadora'), entrada,
  contas: z.object({ perfil, operacao, objetivo, reparacao, preco, desconto, iva, mediana: mediana.nullable().default(null) }).nullable().default(null),
}).refine(({ contas: c }) => !(c?.perfil === 'lojista' && c.operacao === 'vender' && c.preco === null), { path: ['contas', 'preco'], error: FALTA_PRECO })
  // Os valores do negócio estão todos em "contas": a entrada é só o carro.
  .transform(p => ({ ...p, entrada: { ...p.entrada, operacao: p.contas?.operacao ?? p.entrada.operacao, preco: null, reparacao: 0 } }));

/** Sempre com os mesmos campos, para um "ano: null" e um ano em falta serem a mesma consulta. */
const completar = (f: FiltroMercado) => ({ marca: f.marca, modelo: f.modelo, ano: f.ano ?? null, kmMin: f.kmMin ?? null, kmMax: f.kmMax ?? null, combustivel: f.combustivel ?? null, caixa: f.caixa ?? null, versao: f.versao ?? null });
const comparacao = z.object({ tipo: z.literal('comparacao'), modelos: comparacaoSchema.shape.modelos.transform(l => l.map(completar)) });

/** Sem "tipo" é uma avaliação, como antes de haver outros. */
export const consultaSchema = z.preprocess(
  c => (c && typeof c === 'object' && !('tipo' in c) ? { ...c, tipo: 'avaliacao' } : c),
  z.discriminatedUnion('tipo', [avaliacao, calculadora, comparacao], 'Tipo de consulta desconhecido.'),
);
export const consultaIdSchema = z.object({ id: z.uuid('Consulta desconhecida.') });
