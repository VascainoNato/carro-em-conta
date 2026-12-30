import type { Consulta } from "./consulta.types";
import type { TipoConta } from "./conta.types";
import type { TipoAviso } from "./notificacao.types";
import type { Operacao } from "./simulacao.types";
import type { CarroPedido, FaseAtendimento } from "./solicitacao.types";

export type TipoAnexo = "imagem" | "audio" | "video" | "documento";
export interface AnexoChat { id: string; tipo: TipoAnexo; nome: string; mime: string; bytes: number }
export interface Pessoa { id: string; nome: string; funcao: TipoConta; suspensa: boolean; ligada: boolean }
export interface Mensagem {
  id: number; conversa: string; /** Escolhida aqui: enviar outra vez a mesma não a repete. */ chave: string;
  /** Null se a conta já foi apagada. */ autor: string | null;
  texto: string; criadaEm: string; apagada: boolean; anexo: AnexoChat | null;
  /** "id" a null: a conta de quem a fez já foi apagada, mas o resumo e o PDF ficam. "resumo" a null: está cancelada. */
  consulta: { id: string | null; resumo: Consulta | null } | null;
  /** Uma proposta do stand, numa conversa com um cliente. "codigo" a null: já não abre. */ proposta: { codigo: string | null; /** Só num intervalo. */ precoDe: number | null; preco: number; validaAte: string } | null;
}
/** Com quem e sobre o quê é uma conversa entre um particular e um stand. Os nomes vêm aqui porque nenhum dos lados vê a lista de pessoas do outro. */
export interface ConversaCliente {
  solicitacao: string; stand: string; cliente: string; operacao: Operacao; carro: CarroPedido; fase: FaseAtendimento; /** Se ainda se pode escrever. */ aberta: boolean;
  /** Quem está ou já esteve nela. */ pessoas: { id: string; nome: string; cliente: boolean }[];
}
export interface Conversa { id: string; tipo: "geral" | "grupo" | "direta" | "cliente"; nome: string | null; cliente: ConversaCliente | null; participantes: { id: string; lida: number }[]; porLer: number; ultima: Mensagem | null }
/** Da mais nova para a mais antiga. */
export interface PaginaMensagens { mensagens: Mensagem[]; haMais: boolean }

/** O que chega pela ligação. */
export type Evento =
  | { tipo: "mensagem"; mensagem: Mensagem } | { tipo: "apagada"; conversa: string; id: number } | { tipo: "consulta"; conversa: string }
  | { tipo: "lida"; conversa: string; pessoa: string; ate: number } | { tipo: "escrever"; conversa: string; pessoa: string }
  | { tipo: "presenca"; ligadas: string[] } | { tipo: "conversas" } | { tipo: "notificacao"; assunto: TipoAviso; /** Nos avisos de mensagens. */ conversa?: string } | { tipo: "processo"; consulta: string } | { tipo: "quadro" };

export interface FicheiroEscolhido { tipo: TipoAnexo; ficheiro: File }
/** Uma mensagem que ainda não chegou ao servidor. */
export interface Envio { chave: string; conversa: string; texto: string; anexo: FicheiroEscolhido | null; /** Já no servidor: não se envia outra vez. */ anexoId: string | null; erro: string | null }

export interface VistaConversa { id: string; nome: string; tipo: Conversa["tipo"]; iniciais: string; /** A cor da pessoa. Null num grupo. */ tom: number | null; /** Numa conversa com um cliente, o carro de que se fala. */ assunto: string | null; ligada: boolean; resumo: string; quando: string; porLer: number }
export interface VistaMensagem {
  id: number; minha: boolean; /** A anterior é da mesma pessoa e do mesmo dia. */ seguida: boolean; /** Quem escreveu, nas conversas de várias pessoas. */ autor: { nome: string; iniciais: string; tom: number } | null; texto: string; hora: string; dia: string | null; apagada: boolean; lida: boolean;
  anexo: (AnexoChat & { url: string; tamanho: string }) | null; consulta: Consulta | null; /** "outro-lado": é da outra parte, e só se vê o cartão e o PDF. */ consultaAbre: "sim" | "outro-lado" | "nao"; consultaCancelada: boolean;
  proposta: { preco: string; validade: string; /** Null: já não abre. */ href: string | null } | null;
}
