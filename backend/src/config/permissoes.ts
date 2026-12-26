import type { TipoConta } from '../types/conta.types.ts';
import type { Permissao } from '../types/permissao.types.ts';

const DE_TODOS: Permissao[] = ['consultas:proprias', 'conta:editar'];

/**
 * O que cada função pode fazer. É o único sítio onde isto se decide: o resto do código pergunta por uma permissão, nunca pela função.
 * A permissão diz o que se pode fazer; em que dados, diz a loja da sessão. As duas são sempre confirmadas.
 */
export const PERMISSOES: Record<TipoConta, readonly Permissao[]> = {
  particular: [...DE_TODOS, 'conta:tipo'],
  vendedor: [...DE_TODOS, 'chat:usar'],
  lojista: [...DE_TODOS, 'conta:tipo', 'loja:editar', 'colaboradores:gerir', 'consultas:loja', 'chat:usar', 'chat:grupos'],
};

/** Uma função ou uma permissão desconhecida é recusada. */
export const pode = (tipo: TipoConta, permissao: Permissao): boolean => PERMISSOES[tipo]?.includes(permissao) ?? false;
