import type { Filtro } from "./mercado.types";

/** Como a loja vê uma proposta que enviou. */
export interface Proposta {
  id: string; codigo: string; cliente: string; /** Null se não foi indicado, ou se já foi apagado. */ email: string | null; /** Quando seguiu por email. */ enviadaEm: string | null;
  preco: number; /** AAAA-MM-DD, incluído. */ validaAte: string; criadaEm: string; estado: "valida" | "expirada" | "desativada";
}
export interface PedidoProposta { cliente: string; email: string | null; preco: number; dias: number; mensagem: string | null }
/** Como o cliente a vê. A API não envia mais nada: nem o máximo, nem o lucro, nem as despesas, nem o número da consulta. */
export interface PropostaPublica {
  operacao: "comprar" | "vender"; carro: Pick<Filtro, "marca" | "modelo"> & { ano: number | null; km: number | null; combustivel: string | null; caixa: string | null };
  preco: number; cliente: string; mensagem: string | null; criadaEm: string; validaAte: string; expirada: boolean; loja: string; vendedor: string; /** O email de quem a enviou. */ contacto: string;
}
/** O mesmo na página e no PDF. */
export interface VistaProposta { titulo: string; saudacao: string; carro: string; dados: { rotulo: string; valor: string }[]; rotuloPreco: string; preco: string; validade: string; expirada: boolean; mensagem: string | null; loja: string; vendedor: string; contacto: string; responder: string; feitaEm: string; nota: string; tema: "comprar" | "vender" }
