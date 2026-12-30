export interface RespostaSucesso<T> { sucesso: true; dados: T; meta?: Record<string, unknown> }

export interface DetalheErro {
  /** Só em DEMASIADOS_PEDIDOS: quanto falta para poder repetir. */
  tentarEmSegundos?: number;
  /** Só em CODIGO_INVALIDO. */
  tentativasRestantes?: number;
}

export interface RespostaErro {
  sucesso: false;
  erro: { codigo: CodigoErro; mensagem: string; pedidoId: string; campos?: { campo: string; mensagem: string }[] } & DetalheErro;
}

export type CodigoErro = 'PEDIDO_INVALIDO' | 'NAO_ENCONTRADO' | 'CONSULTA_CANCELADA' | 'CONSULTA_INDISPONIVEL' | 'CODIGO_INVALIDO' | 'CODIGO_EXPIRADO' | 'CODIGO_ESGOTADO' | 'SEM_SESSAO' | 'SEM_PERMISSAO' | 'ACESSO_SUSPENSO' | 'LOJA_COM_EQUIPA' | 'PROCESSO_MUDOU' | 'QUADRO_MUDOU' | 'SOLICITACAO_ABERTA' | 'SOLICITACAO_MUDOU' | 'PEDIDO_MUDOU' | 'PEDIDO_ACEITE' | 'LIMITE_ATINGIDO' | 'DEMASIADOS_PEDIDOS' | 'SERVICO_INDISPONIVEL' | 'BANCO_INDISPONIVEL' | 'ERRO_INTERNO';
