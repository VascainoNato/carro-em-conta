export interface AnuncioLido {
  idExterno: string; url: string; titulo: string; preco: number;
  ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  /** Só quando a fonte já os diz. Sem eles, são lidos do título. */
  marca?: string; modelo?: string;
  distrito?: string | null;
}

/** Anúncio pronto a gravar na tabela recolha, já com marca, modelo e chave. */
export interface LinhaRecolha {
  id_externo: string; url: string; titulo: string; preco: number;
  ano: number | null; km: number | null; combustivel: string | null; caixa: string | null;
  marca: string | null; modelo: string | null; variante: string | null; versao: string | null; chave: string | null;
  distrito: string | null;
}
