import type { HistoriaAnuncio } from './avaliacao.types.ts';

export interface LinkLido { /** Sem o que vem depois do "?", que só serve para seguir a pessoa. */ url: string; site: string; /** O que o próprio link diz do carro. */ texto: string }
/** O carro que o anúncio descreve. O que não se percebeu vem a null e a pessoa completa. */
export interface CarroDoAnuncio { marca: string | null; modelo: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null; preco: number | null }
export interface LeituraAnuncio {
  link: string; site: string;
  /** Se já temos este anúncio. Quando não, os dados vêm do link e do texto colado. */
  encontrado: boolean;
  carro: CarroDoAnuncio;
  /** Só com sessão, como qualquer outro dado do mercado. */
  historia: HistoriaAnuncio | null;
}
/** O anúncio como está gravado. */
export interface AnuncioGravado {
  id: string; marca: string | null; modelo: string | null; variante: string | null; ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  preco: number; preco_inicial: number; estado: 'ativo' | 'ausente' | 'encerrado'; visto_em: string; dias: number; desde_o_inicio: boolean; fonte: string; url: string;
  precos: { data: string; preco: number }[];
}
