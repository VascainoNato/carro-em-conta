export type CodigoErro =
  | "PEDIDO_INVALIDO"
  | "NAO_ENCONTRADO"
  | "CONSULTA_CANCELADA"
  | "CONSULTA_INDISPONIVEL"
  | "CODIGO_INVALIDO"
  | "CODIGO_EXPIRADO"
  | "CODIGO_ESGOTADO"
  | "SEM_SESSAO"
  | "SEM_PERMISSAO"
  | "ACESSO_SUSPENSO"
  | "LOJA_COM_EQUIPA"
  | "PROCESSO_MUDOU"
  | "QUADRO_MUDOU"
  | "SOLICITACAO_ABERTA"
  | "SOLICITACAO_MUDOU"
  | "LIMITE_ATINGIDO"
  | "DEMASIADOS_PEDIDOS"
  | "SERVICO_INDISPONIVEL"
  | "BANCO_INDISPONIVEL"
  | "ERRO_INTERNO"
  /** Criado no frontend, quando a API não responde ou não devolve o formato esperado. */
  | "API_INDISPONIVEL";

export interface CampoInvalido { campo: string; mensagem: string }

/** Só em alguns erros: quanto falta para se poder repetir e quantas vezes ainda se pode errar o código. */
export interface DetalheErro { tentarEmSegundos?: number; tentativasRestantes?: number }

export interface RespostaSucesso<T> { sucesso: true; dados: T; meta?: Record<string, unknown> }

export interface RespostaErro {
  sucesso: false;
  erro: DetalheErro & { codigo: CodigoErro; mensagem: string; pedidoId: string; campos?: CampoInvalido[] };
}

export type Resposta<T> = RespostaSucesso<T> | RespostaErro;
