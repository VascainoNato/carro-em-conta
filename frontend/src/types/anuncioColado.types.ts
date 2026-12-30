import type { HistoriaAnuncio } from "./avaliacao.types";

/** O que se percebeu de um anúncio. O que falta vem a null, e a pessoa completa. */
export interface LeituraAnuncio {
  link: string; site: string;
  /** Se já temos este anúncio. Quando não, os dados vêm do link e do texto colado. */
  encontrado: boolean;
  carro: { marca: string | null; modelo: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null; preco: number | null };
  /** Só com sessão. */
  historia: HistoriaAnuncio | null;
}
/** O que se diz por cima do formulário, antes de a pessoa confirmar. */
export interface VistaLeitura { titulo: string; texto: string; linhas: { rotulo: string; valor: string }[] }
