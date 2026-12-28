import type { Consulta } from "./consulta.types";
import type { TipoConta } from "./conta.types";
import type { TipoAviso } from "./notificacao.types";

export type TipoAnexo = "imagem" | "audio" | "video" | "documento";
export interface AnexoChat { id: string; tipo: TipoAnexo; nome: string; mime: string; bytes: number }
export interface Pessoa { id: string; nome: string; funcao: TipoConta; suspensa: boolean; ligada: boolean }
export interface Mensagem {
  id: number; conversa: string; /** Escolhida aqui: enviar outra vez a mesma não a repete. */ chave: string;
  /** Null se a conta já foi apagada. */ autor: string | null;
  texto: string; criadaEm: string; apagada: boolean; anexo: AnexoChat | null;
  /** "id" a null: a conta de quem a fez já foi apagada, mas o resumo e o PDF ficam. "resumo" a null: está cancelada. */
  consulta: { id: string | null; resumo: Consulta | null } | null;
}
export interface Conversa { id: string; tipo: "geral" | "grupo" | "direta"; nome: string | null; participantes: { id: string; lida: number }[]; porLer: number; ultima: Mensagem | null }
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

export interface VistaConversa { id: string; nome: string; tipo: Conversa["tipo"]; iniciais: string; /** A cor da pessoa. Null num grupo. */ tom: number | null; ligada: boolean; resumo: string; quando: string; porLer: number }
export interface VistaMensagem {
  id: number; minha: boolean; /** A anterior é da mesma pessoa e do mesmo dia. */ seguida: boolean; /** Quem escreveu, nas conversas de várias pessoas. */ autor: { nome: string; iniciais: string; tom: number } | null; texto: string; hora: string; dia: string | null; apagada: boolean; lida: boolean;
  anexo: (AnexoChat & { url: string; tamanho: string }) | null; consulta: Consulta | null; consultaAbre: boolean; consultaCancelada: boolean;
}
