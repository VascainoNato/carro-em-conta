import type { Consulta } from './consulta.types.ts';
import type { TipoConta } from './conta.types.ts';
import type { TipoAviso } from './notificacao.types.ts';
import type { CarroPedido, FaseAtendimento } from './solicitacao.types.ts';

export type TipoAnexo = 'imagem' | 'audio' | 'video' | 'documento';
export interface AnexoChat { id: string; tipo: TipoAnexo; nome: string; mime: string; bytes: number }
/** Sem emails: a equipa só precisa do nome dos colegas. */
export interface Pessoa { id: string; nome: string; funcao: TipoConta; suspensa: boolean }

export interface Mensagem {
  id: number; conversa: string; /** A que o navegador escolheu. */ chave: string;
  /** null se a conta já foi apagada. */
  autor: string | null;
  texto: string; criadaEm: string; apagada: boolean;
  anexo: AnexoChat | null;
  /** "id" a null: a conta de quem a fez já foi apagada, mas o resumo e o PDF ficam. "resumo" a null: está cancelada, e não se vê nada dela. */
  consulta: { id: string | null; resumo: Consulta | null } | null;
  /** Uma proposta do stand, numa conversa com um cliente. "codigo" a null: já não abre. */
  proposta: { codigo: string | null; /** Só num intervalo. */ precoDe: number | null; preco: number; validaAte: string } | null;
}
/** Com quem e sobre o quê é uma conversa entre um particular e um stand. Os nomes vêm aqui porque nenhum dos lados vê a lista de pessoas do outro. */
export interface ConversaCliente {
  solicitacao: string; stand: string; cliente: string; operacao: 'comprar' | 'vender'; carro: CarroPedido; fase: FaseAtendimento;
  /** Se ainda se pode escrever. */ aberta: boolean;
  /** Quem está ou já esteve nela. */ pessoas: { id: string; nome: string; cliente: boolean }[];
}
export interface Conversa {
  id: string; tipo: 'geral' | 'grupo' | 'direta' | 'cliente'; nome: string | null; cliente: ConversaCliente | null;
  /** Quem está nela, e até que mensagem leu. */
  participantes: { id: string; lida: number }[];
  porLer: number; ultima: Mensagem | null;
}

/** O que segue pela ligação. As mensagens já estão no banco quando saem. */
export type Evento =
  | { tipo: 'mensagem'; mensagem: Mensagem }
  | { tipo: 'apagada'; conversa: string; id: number }
  /** Uma consulta partilhada nesta conversa foi cancelada, reativada ou mudou de nome. */
  | { tipo: 'consulta'; conversa: string }
  | { tipo: 'lida'; conversa: string; pessoa: string; ate: number }
  | { tipo: 'escrever'; conversa: string; pessoa: string }
  | { tipo: 'presenca'; ligadas: string[] }
  /** A lista de conversas mudou: pedir outra vez. */
  | { tipo: 'conversas' }
  /** Há um aviso novo no sino: pedir a lista outra vez. */
  | { tipo: 'notificacao'; assunto: TipoAviso; /** Se for de mensagens: quem a tem aberta não precisa do aviso. */ conversa?: string }
  /** O processo desta consulta mudou de estado. */
  | { tipo: 'processo'; consulta: string }
  /** O lojista mudou as colunas do quadro. */
  | { tipo: 'quadro' };

export interface Avisos {
  enviar(contas: string[], e: Evento): void;
  ligadas(contas: string[]): string[];
  fecharConta(contaId: string): void;
  fecharSessao(tokenHash: string): void;
}
/** Onde ficam os ficheiros do chat. Cada loja tem a sua pasta, para se apagar tudo com ela. */
export interface Ficheiros {
  /** Escreve à medida que chega e pára ao passar do máximo, com null. */
  guardar(loja: string, id: string, dados: AsyncIterable<Buffer>, maximo: number): Promise<number | null>;
  ler(loja: string, id: string): Promise<Buffer>;
  caminho(loja: string, id: string): string;
  apagar(loja: string, id: string): Promise<void>;
  apagarLoja(loja: string): Promise<void>;
}
