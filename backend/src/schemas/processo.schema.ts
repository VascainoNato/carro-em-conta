import { z } from 'zod';
import { CARTOES_MAXIMO, CARTOES_POR_COLUNA, DIAS_NO_QUADRO } from '../config/processos.ts';
import { MOTIVOS_PERDA } from '../types/processo.types.ts';
import { consultaIdSchema } from './consulta.schema.ts';
import { colunaSchema } from './quadro.schema.ts';
import { FALHA_OBJETIVO, objetivoCerto, simulacaoSchema } from './simulacao.schema.ts';

const { objetivo, objetivoEm, reparacao, iva } = simulacaoSchema.shape;
const texto = z.string().trim().max(500, 'Use até 500 caracteres.');
const mensagem = texto.nullable().default(null).transform(t => t || null), explicacao = (falta: string) => z.string(falta).pipe(texto.min(1, falta));
const euros0 = (falta: string) => z.number(falta).min(0, 'Indique um valor igual ou acima de zero.').max(5_000_000, 'O valor é demasiado alto.');
const euros = (falta: string) => z.number(falta).positive('Indique um valor acima de zero.').max(5_000_000, 'O valor é demasiado alto.');
const VAZIO = 'Escolha pelo menos um ponto.';
export const precoSchema = z.object({ de: euros('Indique o preço.').nullable().default(null), ate: euros('Indique o preço.') }).refine(p => p.de === null || p.de < p.ate, { path: ['ate'], error: 'Indique um valor acima do primeiro.' });
/** Só entram os pontos escolhidos. A percentagem confirma-se no serviço, que sabe se a consulta é de um profissional. */
const pontosSchema = z.strictObject({
  preco: precoSchema.optional(), lucro: z.object({ objetivo, objetivoEm }).optional(), reparacao: euros0('Indique as reparações e despesas.').optional(), iva: z.boolean().optional(),
  carro: explicacao('Diga o que falta confirmar.').optional(), outro: explicacao('Escreva o que quer alterar.').optional(),
}, VAZIO).refine(p => Object.values(p).some(v => v !== undefined), VAZIO);
const versao = z.number().int().min(0);

export const contasSchema = z.object({ objetivo, objetivoEm, reparacao, iva }).refine(objetivoCerto, { path: ['objetivo'], error: FALHA_OBJETIVO });
/** Um preço por experimentar, com as contas corrigidas se ainda não estiverem gravadas. */
export const verPrecoSchema = z.object({ preco: precoSchema, contas: contasSchema.nullable().default(null), /** É o preço para o cliente, que pode ser do outro lado das contas. */ proposta: z.boolean().default(false) });
export const processoIdSchema = consultaIdSchema;
export const quadroSchema = z.object({
  coluna: colunaSchema, pessoa: z.uuid('Esta pessoa não existe.').optional(),
  dias: z.coerce.number().int().min(1).max(366).default(DIAS_NO_QUADRO), quantos: z.coerce.number().int().min(1).max(CARTOES_MAXIMO).default(CARTOES_POR_COLUNA),
});
export const acaoSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('pedir'), versao, mensagem, contas: contasSchema.nullable().default(null), posicao: precoSchema.nullable().default(null) }),
  z.object({ acao: z.literal('aprovar'), versao, mensagem, contas: contasSchema.nullable().default(null), valor: euros('Indique o preço.').nullable().default(null), minimo: euros('Indique o preço.').nullable().default(null) }),
  z.object({ acao: z.literal('devolver'), versao, mensagem, pedido: pontosSchema }),
  z.object({ acao: z.literal('recusar'), versao, mensagem: explicacao('Escreva o motivo.') }),
  z.object({ acao: z.literal('propor'), versao }),
  z.object({ acao: z.literal('aceitar'), versao }),
  z.object({ acao: z.literal('mover'), versao, coluna: colunaSchema }),
  z.object({ acao: z.literal('fechar'), versao, mensagem, precoFinal: euros('Indique o preço final.') }),
  z.object({ acao: z.literal('perder'), versao, mensagem, motivo: z.enum(MOTIVOS_PERDA, 'Escolha o motivo.') }),
], 'Ação desconhecida.');
