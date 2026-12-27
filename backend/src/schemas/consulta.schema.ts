import { z } from 'zod';
import type { FiltroMercado } from '../types/mercado.types.ts';
import { avaliacaoSchema } from './avaliacao.schema.ts';
import { comparacaoSchema } from './mercado.schema.ts';
import { FALHA_OBJETIVO, objetivoCerto, simulacaoSchema } from './simulacao.schema.ts';

const { perfil, operacao, objetivo, objetivoEm, reparacao, preco, iva, desconto, mediana } = simulacaoSchema.shape;
const entrada = avaliacaoSchema.omit({ concelho: true });
const FALTA_PRECO = 'Indique quanto pagou pelo carro', OBJETIVO = { path: ['objetivo'], error: FALHA_OBJETIVO };

const avaliacao = z.object({ tipo: z.literal('avaliacao'), entrada, contas: z.object({ operacao, objetivo, objetivoEm, reparacao, preco, iva }).refine(objetivoCerto, OBJETIVO).nullable().default(null) })
  .refine(p => p.contas?.operacao !== 'vender' || (p.entrada.operacao === 'vender' && p.contas.preco !== null), { path: ['contas', 'preco'], error: FALTA_PRECO });

const calculadora = z.object({
  tipo: z.literal('calculadora'), entrada,
  contas: z.object({ perfil, operacao, objetivo, objetivoEm, reparacao, preco, desconto, iva, mediana: mediana.nullable().default(null) }).refine(objetivoCerto, OBJETIVO).nullable().default(null),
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
const id = z.uuid('Consulta desconhecida.');
export const consultaIdSchema = z.object({ id });
export const acessoSchema = z.object({ id, conversa: z.uuid('Esta conversa não existe.') });
export const listaSchema = z.object({ estado: z.enum(['ativas', 'canceladas'], 'Estado desconhecido.').default('ativas') });
/** Vazio volta ao nome do carro. */
export const nomeSchema = z.object({ nome: z.string('Indique o nome.').trim().max(60, 'Use até 60 caracteres.').transform(n => n || null) });
/** Com ou sem traços, em maiúsculas ou minúsculas. */
export const numeroSchema = z.object({ numero: z.string().max(40).transform(n => n.toUpperCase().replace(/[^A-Z0-9]/g, '')).pipe(z.string().regex(/^TA[2-9A-HJ-NP-Z]{8}$/, 'O número da consulta não é válido.')).transform(n => `TA-${n.slice(2, 6)}-${n.slice(6)}`) });
