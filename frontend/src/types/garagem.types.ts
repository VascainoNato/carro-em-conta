import type { Tom, VistaLinha } from "./ecra.types";
import type { Avaliacao } from "./avaliacao.types";
import type { Lembretes } from "./lembrete.types";
import type { UnidadeObjetivo } from "./simulacao.types";
import type { OfertaZona } from "./zona.types";

/** O contrato está em backend/src/types/garagem.types.ts. */
export type Frequencia = "semanal" | "mensal" | "trimestral";
export interface DadosLoja { /** Dia em que entrou no stand. */ entradaEm: string; precoCompra: number | null; /** Null se o stand não sabe: ficam fora das contas. */ despesas: number | null; objetivo: number | null; objetivoEm: UnidadeObjetivo; iva: boolean; /** O que custa ter o carro parado um dia, segundo o stand. */ custoDia: number | null; anunciado: number | null }
/** O ano certo ou, com "ano" a null, um intervalo com pelo menos um dos lados. */
export interface CarroGaragem { marca: string; modelo: string; ano: number | null; anoMin?: number; anoMax?: number; km: number | null; combustivel: string | null; caixa: string | null }
export interface PedidoViatura extends CarroGaragem { nome: string | null; aviso: Frequencia | null; /** Só numa loja. */ loja: DadosLoja | null }
export interface PrecoDia { dia: string; mercado: number }
export interface ContasGaragem {
  dias: number; /** De 0 a 3: quantos dos 30, 60 e 90 dias já passaram. */ fase: number; custoParado: number;
  /** Negativo se o preço subiu. */ desvalorizacao: number | null; precoComLucro: number | null; lucroEntrada: number | null; lucroHoje: number | null; /** Negativo se hoje se prevê ganhar mais. */ lucroPerdido: number | null;
}
export interface Viatura extends PedidoViatura { id: string; criadaEm: string; consulta: string | null; /** Null enquanto não houve carros suficientes para dar um preço. */ primeiro: PrecoDia | null; atual: PrecoDia | null; medidoEm: string | null; /** Avisar de subidas e descidas. Só numa conta particular. */ tendencia: boolean; contas: ContasGaragem | null }
export interface ViaturaAberta extends Viatura { valores: { dia: string; mercado: number | null; anuncios: number }[]; lembretes: Lembretes }
/** O que a API junta para o PDF de um carro. */
export interface RelatorioViatura { viatura: ViaturaAberta; avaliacao: Avaliacao; /** Todas as versões e anos do modelo. */ oferta: { modelo: string; zonas: OfertaZona[] } }

export type OrdemGaragem = "recentes" | "parados" | "valor";
export type DiasParado = "" | "30" | "60" | "90";
export interface ResumoGaragem { total: number; maximo: number; valor: number; comValor: number; loja: { fases: number[]; custoParado: number; lucroPerdido: number | null; comLucro: number } | null }
export interface PaginaGaragem { itens: Viatura[]; total: number; paginas: number; resumo: ResumoGaragem }

export type EstadoStock = "recebido" | "tratamento" | "concluido";
export interface EnvioStock { id: string; nome: string; tamanho: number; estado: EstadoStock; pessoa: string | null; criadoEm: string; mudouEm: string }

export interface VistaViatura {
  id: string; titulo: string; detalhe: string; preco: string | null; /** A diferença para o primeiro valor. */ mudanca: { sentido: "subiu" | "desceu" | "igual"; texto: string } | null;
  /** Há quanto tempo está no stand. Só numa loja. */ parado: { dias: string; texto: string; tom: Tom } | null;
}
export interface VistaViaturaAberta extends VistaViatura { linha: VistaLinha | null; nota: string; aviso: string; contas: { rotulo: string; valor: string; resultado?: boolean }[]; faltam: string | null; /** Os próximos do IUC, da inspeção e do seguro. Null se não há lembretes para escolher. */ prazos: { rotulo: string; valor: string }[] | null }
