import { z } from 'zod';
import { PRAZOS, RESULTADOS, VER } from '../types/consulta.types.ts';
import type { FiltroMercado } from '../types/mercado.types.ts';
import { entradaSchema as entrada } from './avaliacao.schema.ts';
import { linkSchema } from './anuncioColado.schema.ts';
import { intervalosCertos as conferir, semLimitesVazios } from './intervalo.schema.ts';
import { comparacaoSchema } from './mercado.schema.ts';
import { paginacao } from './pagina.schema.ts';
import { FALHA_OBJETIVO, objetivoCerto, simulacaoSchema } from './simulacao.schema.ts';

const { perfil, operacao, objetivo, objetivoEm, reparacao, preco, iva, desconto, mediana } = simulacaoSchema.shape;
const FALTA_PRECO = 'Indique quanto pagou pelo veículo', OBJETIVO = { path: ['objetivo'], error: FALHA_OBJETIVO };

/** Quem vai mesmo comprar ou vender diz quando. */
export const interesseSchema = z.discriminatedUnion('intencao', [
  z.object({ intencao: z.literal('negocio'), prazo: z.enum(PRAZOS, 'Indique quando.') }),
  z.object({ intencao: z.literal('valor'), prazo: z.null().default(null) }),
], 'Indique o que pretende.');
const avaliacao = z.object({ tipo: z.literal('avaliacao'), entrada, interesse: interesseSchema.nullable().default(null), solicitacao: z.uuid('Este pedido já não está disponível.').nullable().default(null), contas: z.object({ operacao, objetivo, objetivoEm, reparacao, preco, iva }).refine(objetivoCerto, OBJETIVO).nullable().default(null) })
  .refine(p => p.contas?.operacao !== 'vender' || (p.entrada.operacao === 'vender' && p.contas.preco !== null), { path: ['contas', 'preco'], error: FALTA_PRECO });

const calculadora = z.object({
  tipo: z.literal('calculadora'), entrada,
  contas: z.object({ perfil, operacao, objetivo, objetivoEm, reparacao, preco, desconto, iva, mediana: mediana.nullable().default(null) }).refine(objetivoCerto, OBJETIVO).nullable().default(null),
}).refine(({ contas: c }) => !(c?.perfil === 'lojista' && c.operacao === 'vender' && c.preco === null), { path: ['contas', 'preco'], error: FALTA_PRECO })
  // Os valores do negócio estão todos em "contas": a entrada é só o carro.
  .transform(p => ({ ...p, entrada: semLimitesVazios({ ...p.entrada, operacao: p.contas?.operacao ?? p.entrada.operacao, preco: null, precoMin: null, precoMax: null, reparacao: 0 }) }));

/** Sempre com os mesmos campos, para um "ano: null" e um ano em falta serem a mesma consulta. */
const completar = (f: FiltroMercado) => ({ marca: f.marca, modelo: f.modelo, ano: f.ano ?? null, ...(f.anoMin && { anoMin: f.anoMin }), ...(f.anoMax && { anoMax: f.anoMax }), ...(typeof f.km === 'number' && { km: f.km }), kmMin: f.kmMin ?? null, kmMax: f.kmMax ?? null, combustivel: f.combustivel ?? null, caixa: f.caixa ?? null, versao: f.versao ?? null });
const comparacao = z.object({ tipo: z.literal('comparacao'), modelos: comparacaoSchema.shape.modelos.transform(l => l.map(completar)) });

/** Um anúncio é um só carro, à venda por um preço. */
const anuncio = z.object({ tipo: z.literal('anuncio'), entrada, link: linkSchema }).superRefine(({ entrada: e }, ctx) => {
  const falta = (campo: string, message: string) => ctx.addIssue({ code: 'custom', path: ['entrada', campo], message });
  if (e.modelo === null) falta('modelo', 'Indique o modelo.');
  if (e.ano === null) falta('ano', 'Indique o ano.');
  if (e.preco === null) falta('preco', 'Indique o preço do anúncio.');
}).transform(p => ({ ...p, entrada: { ...p.entrada, operacao: 'comprar' as const, reparacao: 0 }, contas: null }));

/** Sem "tipo" é uma avaliação, como antes de haver outros. */
export const consultaSchema = z.preprocess(
  c => (c && typeof c === 'object' && !('tipo' in c) ? { ...c, tipo: 'avaliacao' } : c),
  z.discriminatedUnion('tipo', [avaliacao, calculadora, anuncio, comparacao], 'Tipo de consulta desconhecido.'),
);
const id = z.uuid('Consulta desconhecida.');
export const consultaIdSchema = z.object({ id });
export const acessoSchema = z.object({ id, conversa: z.uuid('Esta conversa não existe.') });
const palavras = z.string().trim().max(60, 'Use até 60 caracteres.').optional(), dia = z.iso.date('Indique uma data completa.').optional();
const ano = z.coerce.number().int().min(1950).max(2039).optional(), km = z.coerce.number().int().min(0).max(2_000_000).optional(), euros = z.coerce.number().min(0).max(5_000_000).optional();
const avancado = { nome: palavras, veiculo: palavras, resultado: z.enum(RESULTADOS, 'Resultado desconhecido.').optional(), dataMin: dia, dataMax: dia, anoMin: ano, anoMax: ano, kmMin: km, kmMax: km, precoMin: euros, precoMax: euros, valorMin: euros, valorMax: euros };
const intervalosCertos = conferir(['data', 'ano', 'km', 'preco', 'valor']);
/** Os mesmos filtros servem para a lista e para as contagens. */
export const resumoSchema = z.object(avancado).superRefine(intervalosCertos);
export const listaSchema = z.object({
  estado: z.enum(['ativas', 'canceladas'], 'Estado desconhecido.').default('ativas'),
  tipo: z.enum(['comprar', 'vender', 'comparar', 'calculadora', 'anuncio'], 'Tipo desconhecido.').optional(),
  ver: z.enum(VER, 'Filtro desconhecido.').optional(),
  ...avancado, ...paginacao(20),
}).superRefine(intervalosCertos);
export const procuraSchema = z.object({ q: z.string().trim().max(100, 'Use até 100 caracteres.').default('') });
/** Vazio volta ao nome do carro. */
export const nomeSchema = z.object({ nome: z.string('Indique o nome.').trim().max(60, 'Use até 60 caracteres.').transform(n => n || null) });
/** Com ou sem traços, em maiúsculas ou minúsculas. */
export const numeroSchema = z.object({ numero: z.string().max(40).transform(n => n.toUpperCase().replace(/[^A-Z0-9]/g, '')).pipe(z.string().regex(/^TA[2-9A-HJ-NP-Z]{8}$/, 'O número da consulta não é válido.')).transform(n => `TA-${n.slice(2, 6)}-${n.slice(6)}`) });
