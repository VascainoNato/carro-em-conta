import type { Interesse } from './consulta.types.ts';
import type { FuncaoEquipa } from './conta.types.ts';
import type { Db } from './db.types.ts';
import type { CarroParado, EstadoStock, TendenciaCarro, ValorAvisado } from './garagem.types.ts';
import type { CarroLembrado } from './lembrete.types.ts';
import type { FaseAtendimento, RespostaCliente } from './solicitacao.types.ts';
import type { ResumoSemanal } from './zona.types.ts';
import type { Decisao, EstadoNoQuadro, Ponto } from './processo.types.ts';

/** De que consulta se fala, e o caminho do resultado dela no site. */
export interface AvisoConsulta { consulta: string; numero: string; carro: string; caminho: string; mensagem: string | null }

/** O que cada aviso traz, conforme o assunto. */
export type AssuntoAviso =
  /** Uma pessoa aceitou o convite e entrou com esta função. */
  | { tipo: 'convite-aceite'; dados: { funcao: FuncaoEquipa } }
  /** O dono da loja mudou a função desta conta. */
  | { tipo: 'funcao'; dados: { funcao: FuncaoEquipa } }
  /** Um vendedor pediu a avaliação de uma consulta. */
  | { tipo: 'avaliacao-pedida'; dados: AvisoConsulta }
  /** O gerente respondeu a quem fez a consulta. */
  | { tipo: 'avaliacao-decidida'; dados: AvisoConsulta & { decisao: Decisao; /** O que o gerente pediu para alterar, sem os valores. */ pontos?: Ponto[] } }
  /** Quem fez a consulta aceitou as alterações, e ela ficou aprovada. */
  | { tipo: 'alteracoes-aceites'; dados: AvisoConsulta }
  /** A consulta passou a proposta, a negócio feito ou perdido, ou mudou de coluna. "passo" é o nome que a coluna tinha nesse dia. */
  | { tipo: 'processo-mudou'; dados: AvisoConsulta & { estado: EstadoNoQuadro; passo: string | null } }
  /** Há mensagens por ler numa conversa. É um por conversa, e não traz o que elas dizem. */
  | { tipo: 'mensagem'; dados: { conversa: string; onde: 'geral' | 'grupo' | 'direta' | 'cliente'; /** O nome do grupo ou, numa conversa com um cliente, o do outro lado: o stand ou o cliente. */ nome: string | null; total: number } }
  /** O valor dos carros da garagem que tinham aviso para hoje. Um aviso só, mesmo com vários carros. */
  | { tipo: 'garagem-valor'; dados: { total: number; carros: ValorAvisado[] } }
  /** Os carros da loja que chegaram hoje aos 30, 60 ou 90 dias. */
  | { tipo: 'garagem-parado'; dados: { total: number; carros: CarroParado[] } }
  /** O preço de mercado ou o número de anúncios mudaram muito em 30 dias. Traz os números, e nunca diz o que fazer. */
  | { tipo: 'garagem-tendencia'; dados: { total: number; carros: TendenciaCarro[] } }
  /** Prazos do IUC, da inspeção ou do seguro que estão perto. "total" conta prazos: um carro pode ter mais do que um. */
  | { tipo: 'garagem-lembrete'; dados: { total: number; carros: CarroLembrado[] } }
  /** Um particular quer propostas. Só diz o primeiro nome: o resto só se sabe depois de aceitar. Sem nome, não o tinha autorizado. */
  | { tipo: 'solicitacao-nova'; dados: { nome?: string; solicitacao: string; carro: string; marca: string; operacao: 'comprar' | 'vender'; concelho: string; prazo: Interesse['prazo'] } }
  /** Para o particular, ao pedir: a quantos stands chegou, e de que distritos. "zonas" a null é Portugal inteiro. */
  | { tipo: 'solicitacao-enviada'; dados: { solicitacao: string; carro: string; operacao: 'comprar' | 'vender'; stands: number; zonas: string[] | null } }
  /** Já passou muito tempo desde o pedido: ainda há interesse? */
  | { tipo: 'solicitacao-pergunta'; dados: { solicitacao: string; carro: string; operacao: 'comprar' | 'vender'; dias: number } }
  /** Para o particular: um stand aceitou o pedido, mudou de fase, enviou uma proposta ou deixou de o tratar. "codigo" é o da proposta. */
  | { tipo: 'solicitacao-fase'; dados: { solicitacao: string; carro: string; operacao: 'comprar' | 'vender'; fase: FaseAtendimento; codigo?: string } }
  /** Para quem vai tratar do pedido na loja. O contacto só está no site. */
  | { tipo: 'pedido-atribuido'; dados: { solicitacao: string; carro: string; marca: string; operacao: 'comprar' | 'vender'; concelho: string; prazo: Interesse['prazo'] } }
  /** O particular respondeu ao stand: quer falar, não tem interesse, ou confirmou ou não o negócio. */
  | { tipo: 'pedido-resposta'; dados: { solicitacao: string; carro: string; operacao: 'comprar' | 'vender'; resposta: RespostaCliente; conversa: string | null } }
  /** O particular encerrou o pedido que a loja estava a tratar. */
  | { tipo: 'pedido-encerrado'; dados: { solicitacao: string; carro: string; operacao: 'comprar' | 'vender' } }
  /** Os pedidos de antes das solicitações. Já não se criam, mas podem estar no sino. */
  | { tipo: 'pedido-cliente'; dados: { carro: string; operacao: 'comprar' | 'vender'; concelho: string; contacto: string; /** O carro da garagem da loja mais parecido. */ semelhante: string | null } }
  /** Apareceram anúncios que correspondem a um aviso do mercado. */
  | { tipo: 'mercado-aviso'; dados: { aviso: string; carro: string; zona: string; total: number; precoDe: number; precoAte: number } }
  /** O resumo de segunda-feira. */
  | { tipo: 'resumo-semanal'; dados: ResumoSemanal }
  /** O ficheiro do stock mudou de estado. */
  | { tipo: 'stock-estado'; dados: { ficheiro: string; estado: Exclude<EstadoStock, 'recebido'> } };
export type TipoAviso = AssuntoAviso['tipo'];

export type Notificacao = AssuntoAviso & { id: number; /** O nome de quem se fala, tal como está hoje. */ pessoa: string | null; loja: string | null; criadaEm: string; lida: boolean };
export type NovoAviso = AssuntoAviso & { para: string[]; loja?: string; sobre?: string; /** Segue também por email. */ email?: boolean };
export type Avisar = (a: NovoAviso) => Promise<void>;
/** O que se faz numa transação que também cria avisos. */
export type ComAvisos<T> = (t: Db, avisar: Avisar) => Promise<T>;
