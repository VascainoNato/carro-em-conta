import type { Filtro } from "./mercado.types";
import type { VistaRegua } from "./relatorio.types";

/** Como a loja vê uma proposta que enviou. */
export interface Proposta {
  id: string; codigo: string; cliente: string; /** Null se não foi indicado, ou se já foi apagado. */ email: string | null; /** Quando seguiu por email. */ enviadaEm: string | null;
  /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; /** AAAA-MM-DD, incluído. */ validaAte: string; criadaEm: string; estado: "valida" | "expirada" | "desativada";
}
export interface PedidoProposta { cliente: string; email: string | null; /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; dias: number; mensagem: string | null }
/** Como o cliente a vê. A API não envia mais nada: nem o máximo, nem o lucro, nem as despesas, nem o número da consulta. */
export interface PropostaPublica {
  operacao: "comprar" | "vender"; carro: Pick<Filtro, "marca" | "modelo"> & { ano: number | null; km: number | null; combustivel: string | null; caixa: string | null };
  /** Só num intervalo: vai deste valor até "preco". */ precoDe: number | null; preco: number; cliente: string; mensagem: string | null; criadaEm: string; validaAte: string; expirada: boolean; loja: string; vendedor: string; /** O email de quem a enviou. */ contacto: string; /** Responde a um pedido feito no site: a pessoa também pode falar no chat, com sessão. */ pedido: boolean;
}
/** O mesmo na página e no PDF. */
export interface VistaProposta { titulo: string; saudacao: string; carro: string; dados: { rotulo: string; valor: string }[]; rotuloPreco: string; preco: string; /** Num intervalo, a estrada de um valor ao outro. */ regua: VistaRegua | null; validade: string; expirada: boolean; mensagem: string | null; loja: string; /** Null se tiver o mesmo nome da loja. */ vendedor: string | null; contacto: string; responder: string; pedido: boolean; feitaEm: string; nota: string; tema: "comprar" | "vender" }
