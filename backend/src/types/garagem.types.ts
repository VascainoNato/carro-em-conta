import type { Avaliacao } from './avaliacao.types.ts';
import type { Lembretes } from './lembrete.types.ts';
import type { MetaPagina } from './pagina.types.ts';
import type { Consulta } from './consulta.types.ts';
import type { UnidadeObjetivo } from './simulacao.types.ts';
import type { OfertaZona } from './zona.types.ts';

export const FREQUENCIAS = ['semanal', 'mensal', 'trimestral'] as const;
export type Frequencia = (typeof FREQUENCIAS)[number];

/** De quem é a garagem. A de uma loja é a mesma para toda a equipa. */
export type Dono = { conta: string; loja: null } | { conta: null; loja: string };

/** O ano certo ou, com "ano" a null, um intervalo com pelo menos um dos lados. */
export interface CarroGaragem { marca: string; modelo: string; ano: number | null; anoMin?: number; anoMax?: number; km: number | null; combustivel: string | null; caixa: string | null }
/** O que o stand sabe do carro e mais ninguém. */
export interface DadosLoja {
  /** Dia em que entrou no stand. */
  entradaEm: string;
  precoCompra: number | null; /** A null, não se sabe: as contas não as somam. */ despesas: number | null;
  /** O lucro pretendido. A null, não se fazem contas ao lucro. */
  objetivo: number | null; objetivoEm: UnidadeObjetivo;
  iva: boolean;
  /** O que custa ter o carro parado um dia, segundo o stand. A null, não se sabe. */
  custoDia: number | null;
  anunciado: number | null;
}
export interface PedidoViatura extends CarroGaragem { nome: string | null; aviso: Frequencia | null; loja: DadosLoja | null }

/** "mercado" a null: nesse dia não havia carros suficientes. */
export interface ValorDia { dia: string; mercado: number | null; anuncios: number }
export interface Preco { dia: string; mercado: number }

/** As contas de um carro da loja, com o preço de mercado mais recente. */
export interface ContasGaragem {
  dias: number;
  /** De 0 a 3: quantos dos 30, 60 e 90 dias já passaram. */
  fase: number;
  /** O custo diário do stand vezes os dias. */
  custoParado: number;
  /** Quanto desceu o preço de mercado desde o primeiro valor. Negativo se subiu. Null com um valor só. */
  desvalorizacao: number | null;
  /** O preço a anunciar que mantém o lucro pretendido, já com o custo de estar parado. */
  precoComLucro: number | null;
  /** O lucro se anunciar ao preço de mercado: com o primeiro valor, e com o de hoje menos o custo de estar parado. */
  lucroEntrada: number | null; lucroHoje: number | null;
  /** A diferença entre os dois. Negativo se hoje se prevê ganhar mais. */
  lucroPerdido: number | null;
}
export interface Viatura extends PedidoViatura {
  id: string; criadaEm: string; consulta: string | null;
  /** Null enquanto não houve carros suficientes para dar um preço. */
  primeiro: Preco | null; atual: Preco | null;
  /** Quando se tentou pela última vez. */
  medidoEm: string | null;
  /** Avisar de subidas e descidas do mercado. Só numa conta particular. */
  tendencia: boolean;
  contas: ContasGaragem | null;
}
export interface ViaturaAberta extends Viatura { valores: ValorDia[]; lembretes: Lembretes }
/** O que é preciso para o PDF de um carro. */
export interface RelatorioViatura { viatura: ViaturaAberta; avaliacao: Avaliacao; /** Todas as versões e anos do modelo: na zona da pessoa, no Continente e em Portugal inteiro. */ oferta: { modelo: string; zonas: OfertaZona[] } }

export const ORDENS = ['recentes', 'parados', 'valor'] as const;
export interface FiltroGaragem { /** Só os que estão há pelo menos estes dias. */ dias?: number; ordem: (typeof ORDENS)[number] }
export interface ResumoGaragem {
  total: number; maximo: number;
  /** A soma do preço de mercado, e quantos carros entram nela. */
  valor: number; comValor: number;
  /** Só na loja. "fases": quantos estão há menos de 30, de 30 a 59, de 60 a 89 e há 90 dias ou mais. */
  loja: { fases: number[]; custoParado: number; lucroPerdido: number | null; /** Em quantos se pôde calcular. */ comLucro: number } | null;
}
export type MetaGaragem = MetaPagina & { resumo: ResumoGaragem };

export interface ValorAvisado { id: string; carro: string; mercado: number | null; /** O valor do aviso anterior. */ antes: number | null }
export interface Mudanca { antes: number; agora: number }
/** Só traz o que mudou o suficiente. */
export interface TendenciaCarro { id: string; carro: string; mercado: Mudanca | null; anuncios: Mudanca | null }
export interface CarroParado { id: string; carro: string; dias: number; mercado: number | null; precoComLucro: number | null }

export type OrigemGaragem = Pick<Consulta, 'id'>;

export type EstadoStock = 'recebido' | 'tratamento' | 'concluido';
export interface EnvioStock { id: string; nome: string; tamanho: number; estado: EstadoStock; /** Quem o enviou. */ pessoa: string | null; criadoEm: string; mudouEm: string }
