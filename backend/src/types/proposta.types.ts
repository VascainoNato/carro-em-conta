import type { Consulta } from './consulta.types.ts';

type Entrada = Exclude<Consulta, { tipo: 'comparacao' }>['entrada'];
/** Só o que o cliente vê do carro. */
export type CarroProposto = Pick<Entrada, 'marca' | 'modelo' | 'ano' | 'km' | 'combustivel' | 'caixa'>;
export interface PedidoProposta { cliente: string; email: string | null; /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; dias: number; mensagem: string | null }
/** Como a loja a vê. */
export interface Proposta {
  id: string; codigo: string; cliente: string; /** Null se não foi indicado, ou se já foi apagado. */ email: string | null; /** Quando seguiu por email. */ enviadaEm: string | null;
  /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; /** AAAA-MM-DD, incluído. */ validaAte: string; criadaEm: string; estado: 'valida' | 'expirada' | 'desativada';
}
/** Como o cliente a vê. O preço máximo, o lucro, as despesas e o número da consulta não podem entrar aqui. */
export interface PropostaPublica {
  operacao: 'comprar' | 'vender'; carro: CarroProposto; /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; cliente: string; mensagem: string | null; criadaEm: string; validaAte: string; expirada: boolean;
  loja: string; vendedor: string; /** O email de quem a enviou, para o cliente responder. */ contacto: string; /** Responde a um pedido feito no site: a pessoa também pode falar no chat, com sessão. */ pedido: boolean;
}
