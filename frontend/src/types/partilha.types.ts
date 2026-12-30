import type { Avaliacao, EntradaAvaliacao, VistaAvaliacao } from "./avaliacao.types";
import type { VistaComparacao } from "./ecra.types";
import type { Filtro, ModeloComparado } from "./mercado.types";
import type { DetalheCarro, DetalheComparacao, Tema } from "./relatorio.types";
import type { EntradaSimulacao, Simulacao } from "./simulacao.types";

/** As contas do negócio. Sem mediana, usam o preço do mercado. */
export type ContasPartilha = Omit<EntradaSimulacao, "mediana"> & { mediana: number | null };

/** O que a pessoa escreveu. O servidor refaz as contas: nunca se aceita um resultado vindo do navegador. */
export type PedidoPartilha = { /** Uma consulta já feita: usam-se os preços desse dia. */ consulta?: string } & (
  | { tipo: "avaliacao"; entrada: EntradaAvaliacao; contas: ContasPartilha | null; /** Só muda o aspeto do relatório. */ ferramenta?: "calculadora"; /** O link do anúncio que se avaliou. */ anuncio?: string }
  | { tipo: "comparacao"; modelos: Filtro[] });
export type ResultadoPartilha =
  | { tipo: "avaliacao"; avaliacao: Avaliacao; simulacao: Simulacao | null }
  | { tipo: "comparacao"; modelos: ModeloComparado[] };

/** Um resultado guardado, tal como estava no dia em que foi partilhado. */
export interface Partilha { codigo: string; criadaEm: string; /** O dia dos preços, quando não é o da partilha. */ precosDe?: string; /** O número da consulta. O nome que a pessoa lhe deu nunca sai daqui. */ numero?: string; expiraEm: string; /** O stand de quem partilhou. */ autor: string | null; /** Criado com sessão: o dono pode revogá-lo, e acaba com a conta. */ comDono?: boolean; pedido: PedidoPartilha; resultado: ResultadoPartilha }

export type VistaPartilha = { titulo: string; carro: string; tema: Tema; /** No lugar do nome do tema. */ selo?: string } & ({ tipo: "avaliacao"; vista: VistaAvaliacao; detalhe: DetalheCarro } | { tipo: "comparacao"; vista: VistaComparacao; detalhe: DetalheComparacao });
/** Um link que a pessoa criou, na lista dela. O código não vem: só quem recebeu o link o tem. */
export interface LinkCriado { id: string; titulo: string; criadaEm: string; expiraEm: string }
/** O que se manda ao site para receber o PDF: um resultado, ou o código de um link. */
export type CorpoPdf = { pedido: PedidoPartilha } | { codigo: string } | { /** O código de uma proposta ao cliente. */ proposta: string } | { /** Um carro da garagem de quem pede. */ viatura: string };
/** Uma página do PDF já desenhada, com o texto e os links que tem. As medidas dos links são percentagens da página. */
export interface PaginaPdf { tela: HTMLCanvasElement; texto: string; ligacoes: { url: string; x: number; y: number; largura: number; altura: number }[] }
/** Colegas da loja, um a um, ou um link que qualquer pessoa abre. */
export type DestinoPartilha = "pessoas" | "link";
export type ModoPartilha = "tudo" | "mercado";
