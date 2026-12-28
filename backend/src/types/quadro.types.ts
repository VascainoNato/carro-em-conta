import type { Coluna } from './processo.types.ts';

/** O id é a chave, nas de origem, ou o uuid, nas que a loja criou. */
export interface ColunaQuadro { id: string; origem: Coluna | null; nome: string; /** As de origem podem sair e voltar. */ ativa: boolean; /** Quantas consultas tem agora. */ total: number }
/** "versao" sobe a cada mudança: quem gravar sobre uma antiga é avisado. */
export interface QuadroLoja { versao: number; colunas: ColunaQuadro[] }
/** As colunas que ficam, pela ordem. As que faltam saem, e "destinos" diz para onde vão as consultas delas. */
export interface PedidoQuadro { versao: number; colunas: { id: string | null; nome: string }[]; destinos: Record<string, string> }
