import type { EscalaoIuc, TipoLembrete } from '../types/lembrete.types.ts';

/**
 * As regras dos lembretes, num só sítio. Conferidas em dezembro de 2026:
 * - IUC: Decreto-Lei 161/2026, artigo 6.º (só 2027) e novo artigo 17.º do Código do IUC (a partir de 2028), no Portal das Finanças.
 * - Inspeção: https://www.gov.pt/pt/servicos/levar-o-carro-a-inspecao, para ligeiros de passageiros.
 * - Seguro: Decreto-Lei 72/2008, artigos 41.º (renovação de ano a ano) e 115.º (30 dias para dizer que não se renova).
 * Não confirmado em texto oficial, e por isso sem contas: motos, triciclos e quadriciclos. Também não se fazem para táxis, TVDE, carros de aluguer e de mercadorias.
 * Nesses casos, a pessoa indica a data da próxima inspeção.
 */
/** Uma regra a false deixa de aparecer no site e de dar avisos. O que as pessoas escreveram fica guardado. */
export const LIGADOS: Record<TipoLembrete, boolean> = { iuc: true, inspecao: true, seguro: true };
/** Quantos dias antes se avisa. No seguro, o primeiro chega antes do fim do prazo para não renovar. */
export const DIAS_ANTES: Record<TipoLembrete, readonly number[]> = { iuc: [30, 7], inspecao: [30, 7], seguro: [45, 30, 7] };

/** Os meses em que se paga, conforme o total do ano. Quem não sabe o total é avisado em todos os que podem calhar-lhe. */
const IUC_2027: Record<EscalaoIuc, readonly number[]> = { 'ate-100': [10], 'ate-500': [10], 'mais-500': [7, 10], 'nao-sei': [7, 10] };
const IUC_DESDE_2028: Record<EscalaoIuc, readonly number[]> = { 'ate-100': [4], 'ate-500': [4, 10], 'mais-500': [4, 7, 10], 'nao-sei': [4, 7, 10] };
/** Até 2026 pagava-se no mês da matrícula: desse ano já não se avisa. */
export const mesesDoIuc = (ano: number, escalao: EscalaoIuc) => (ano < 2027 ? [] : (ano === 2027 ? IUC_2027 : IUC_DESDE_2028)[escalao]);

/** Aos 4, 6 e 8 anos da primeira matrícula. Depois, todos os anos. */
export const ANOS_DA_INSPECAO = [4, 6, 8] as const;
export const DIAS_PARA_NAO_RENOVAR = 30;
