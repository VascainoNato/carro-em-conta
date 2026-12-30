import type { Consulta, ContasLojista } from './consulta.types.ts';
import type { Operacao, Simulacao } from './simulacao.types.ts';

/** "consulta" é estar na primeira coluna, com ou sem processo. "propria" é estar numa coluna criada pela loja. */
export type EstadoProcesso = 'propria' | 'avaliacao' | 'alteracoes' | 'aprovada' | 'proposta' | 'feito' | 'perdido' | 'recusada';
export type EstadoNoQuadro = 'consulta' | EstadoProcesso;
/** O que o gerente pode responder. */
export type Decisao = Extract<EstadoProcesso, 'aprovada' | 'alteracoes' | 'recusada'>;
export const COLUNAS = ['consultas', 'avaliacao', 'alteracoes', 'aprovadas', 'proposta', 'concluidas'] as const;
export type Coluna = (typeof COLUNAS)[number];
export type Acao = 'pedir' | 'devolver' | 'aceitar' | 'aprovar' | 'recusar' | 'propor' | 'fechar' | 'perder' | 'mover';
export const MOTIVOS_PERDA = ['preco', 'desistiu', 'outro-lado', 'estado-carro', 'financiamento', 'sem-resposta', 'outro'] as const;
export type MotivoPerda = (typeof MOTIVOS_PERDA)[number];

/** O que se pode corrigir nas contas de uma consulta. */
export type CorrecaoContas = Pick<ContasLojista, 'objetivo' | 'objetivoEm' | 'reparacao' | 'iva'>;
/** Um preço para apresentar ao cliente. "de" a null é um preço certo; com ele, é um intervalo. */
export interface Preco { de: number | null; ate: number }
/** O que o gerente pede para alterar: só os pontos que escolheu. Os dois últimos são texto, e só uma pessoa os pode resolver. */
export interface Pontos { preco?: Preco | undefined; lucro?: Pick<CorrecaoContas, 'objetivo' | 'objetivoEm'> | undefined; reparacao?: number | undefined; iva?: boolean | undefined; carro?: string | undefined; outro?: string | undefined }
export type Ponto = keyof Pontos;
/** "versao" é a que a pessoa tinha à frente: 0 se ainda não havia processo. */
export type PedidoAcao = { versao: number } & (
  | { acao: 'pedir'; mensagem: string | null; contas: CorrecaoContas | null; /** Null se ainda não sabe. */ posicao: Preco | null }
  | { acao: 'aprovar'; mensagem: string | null; contas: CorrecaoContas | null; /** No lugar do que as contas dão. */ valor: number | null; /** O extremo de baixo: por onde começar, ao comprar; o mínimo a aceitar, ao vender. */ minimo: number | null }
  | { acao: 'devolver'; mensagem: string | null; pedido: Pontos }
  | { acao: 'recusar'; mensagem: string }
  | { acao: 'propor' }
  | { acao: 'aceitar' }
  | { acao: 'mover'; /** O id da coluna: ver types/quadro.types.ts. */ coluna: string }
  | { acao: 'fechar'; precoFinal: number; mensagem: string | null }
  | { acao: 'perder'; motivo: MotivoPerda; mensagem: string | null });

export interface Processo {
  estado: EstadoNoQuadro; versao: number; /** Desde quando está neste estado. */ desde: string;
  /** Um gerente ou o dono aprovou-a. */ aprovada: boolean;
  precoFinal: number | null; motivo: MotivoPerda | null;
  /** O preço que quem a fez quer apresentar ao cliente. */ posicao: Preco | null; /** O extremo de baixo do que foi aprovado. */ minimo: number | null; /** O que o gerente pediu, enquanto espera resposta. */ pedido: Pontos | null;
  /** O limite de quem a fez, se a compra o passar. */ acimaDoLimite: number | null;
  /** O que quem pede pode fazer agora. */ acoes: Acao[]; /** Para que colunas a pode mover sem mais dados. */ destinos: string[];
  /** O nome que a loja deu à coluna, se não for o de origem. */ passo?: string; /** Só nas colunas da loja. */ coluna: string | null;
}
/** A consulta já traz os valores corrigidos, se os houver. */
export interface Cartao { consulta: Consulta; autor: { id: string; nome: string }; processo: Processo; /** O pedido de cliente a que responde. Null se a loja a fez por si, ou se já não o trata. */ pedido: string | null }

/** Os valores de que as contas partem. */
export type ContasEmUso = CorrecaoContas & { valor: number | null };
/** Os valores a que os pontos do gerente se referem. */
export interface Agora { preco: Preco | null; contas: ContasEmUso | null }
export interface EventoProcesso { id: number; acao: Acao; quem: string | null; quando: string; mensagem: string | null; dados: { /** O preço indicado ou aprovado. */ preco?: Preco; /** O que o gerente pediu e, ao lado, como estava nesse momento. */ pedido?: Pontos; agora?: Agora; antes?: ContasEmUso; depois?: ContasEmUso; precoFinal?: number; motivo?: MotivoPerda; /** Os nomes das colunas nesse dia. */ de?: string; para?: string; /** A coluna de onde veio foi eliminada. */ eliminada?: boolean } }
export interface DetalheProcesso extends Cartao {
  /** Se quem pede é quem a fez. */ propria: boolean;
  /** O valor que o site deu no dia, antes de qualquer correção. */ valorInicial: number | null;
  /** Como as contas estão agora. Null se não der para as fazer: falta o preço de mercado ou o que se pagou. */ contas: ContasEmUso | null;
  /** Só o lojista escreve o lucro em percentagem e conta com o IVA. */ profissional: boolean;
  /** Se dela pode sair uma proposta ao cliente, e dentro de que preços. O máximo só existe ao comprar e o mínimo ao vender: são os que param a proposta. */ proposta: { pode: 'sim' | 'por-aprovar' | 'nao'; /** O que a loja faz com este cliente. */ operacao: Operacao; /** As contas são do outro lado do negócio, como as de comprar o veículo que depois lhe vende: não dão limites à proposta. */ outrasContas: boolean; maximo: number | null; minimo: number | null; /** Tudo o que foi aprovado. */ aprovado: Preco | null };
  eventos: EventoProcesso[];
}
export type ContasRefeitas = Pick<Simulacao, 'valor' | 'rotulo' | 'veredicto' | 'lucro'>;
/** Um preço visto pelos olhos da loja. Null no que não der para calcular. */
export interface PrecoVisto { preco: number; lucro: number | null; /** O lucro em percentagem deste preço. */ margem: number | null; /** A diferença para o preço de mercado do dia da consulta. */ mercado: { diferenca: number; percentagem: number } | null; veredicto: Simulacao['veredicto'] }
export interface PrecosVistos { de: PrecoVisto | null; ate: PrecoVisto }
