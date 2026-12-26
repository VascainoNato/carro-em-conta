import type { TipoConta } from './conta.types.ts';

export type MotivoRecuperacao = 'sem-acesso' | 'mudou-emprego' | 'email-errado' | 'conta-usada' | 'outro';
export type IdadeConta = 'menos-1-mes' | '1-a-6-meses' | 'mais-6-meses' | 'nao-sei';

export interface PedidoRecuperacao {
  emailConta: string; emailNovo: string; nome: string; tipo: TipoConta;
  nomeStand?: string; nif?: string;
  codigoPostal: string; motivo: MotivoRecuperacao; criada: IdadeConta; mensagem: string;
}

/** Uma resposta ao lado do que está na conta. "certo" é null quando não há com que comparar. */
export interface Comparacao { campo: string; resposta: string; conta: string; certo: boolean | null }
