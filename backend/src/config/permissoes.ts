import type { FuncaoEquipa, TipoConta } from '../types/conta.types.ts';
import type { Permissao } from '../types/permissao.types.ts';

const DE_TODOS: Permissao[] = ['consultas:proprias', 'conta:editar', 'garagem:usar', 'chat:conversar'];
const DE_VENDEDOR: Permissao[] = [...DE_TODOS, 'chat:usar', 'processos:usar', 'solicitacoes:atender'];
const DE_GERENTE: Permissao[] = [...DE_VENDEDOR, 'chat:grupos', 'colaboradores:gerir', 'consultas:loja', 'processos:decidir', 'mercado:ver', 'resumo:receber', 'stock:gerir', 'solicitacoes:gerir'];

/**
 * O que cada função pode fazer. É o único sítio onde isto se decide: o resto do código pergunta por uma permissão, nunca pela função.
 * A permissão diz o que se pode fazer; em que dados, diz a loja da sessão. As duas são sempre confirmadas.
 */
export const PERMISSOES: Record<TipoConta, readonly Permissao[]> = {
  particular: [...DE_TODOS, 'conta:tipo', 'mercado:ver', 'solicitacoes:fazer'],
  vendedor: DE_VENDEDOR,
  gerente: DE_GERENTE,
  lojista: [...DE_GERENTE, 'conta:tipo', 'loja:editar', 'colaboradores:funcoes', 'quadro:editar'],
};

/** Uma função ou uma permissão desconhecida é recusada. */
export const pode = (tipo: TipoConta, permissao: Permissao): boolean => PERMISSOES[tipo]?.includes(permissao) ?? false;

/** Quem esta função pode convidar, suspender e reativar. O dono da loja nunca está na lista. */
export const funcoesGeridas = (tipo: TipoConta): FuncaoEquipa[] => pode(tipo, 'colaboradores:funcoes') ? ['vendedor', 'gerente'] : ['vendedor'];
export const funcoesCom = (permissao: Permissao) => (Object.keys(PERMISSOES) as TipoConta[]).filter(t => pode(t, permissao));
