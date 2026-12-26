import type { Permissao } from './permissao.types.ts';

/** A função de cada um. O lojista criou a loja; o vendedor entrou nela por convite. */
export type TipoConta = 'particular' | 'lojista' | 'vendedor';

export interface Concelho { codigo: string; nome: string; distrito: string }

export interface MoradaEntrada { rua: string; codigoPostal: string; localidade: string; concelho: string }

/** Dados do registo, guardados com o pedido de código até ele ser confirmado. */
export interface NovaConta { nome: string; /** Nunca a palavra-passe escrita. */ senhaHash: string; morada: MoradaEntrada; termosVersao: string; termosAceitesEm: string; /** Entra numa loja, como vendedor. */ conviteId?: string }

export interface Conta {
  id: string; email: string; nome: string; tipo: TipoConta;
  morada: { rua: string; codigoPostal: string; localidade: string; concelho: Concelho };
  /** Só nas contas de lojista. */
  stand: { nome: string; nif: string; verificado: boolean } | null;
  /** A loja do lojista ou do vendedor. */
  loja: { id: string; nome: string } | null;
  /** O que esta conta pode fazer (ver config/permissoes.ts). */
  permissoes: readonly Permissao[];
  /** As contas criadas antes de haver palavra-passe só entram com código, até definirem uma. */
  temSenha: boolean;
  criadaEm: string;
}

export type MudancaTipo = { tipo: 'particular'; /** Obrigatório quando a loja tem vendedores: a loja, o chat e os convites acabam. */ fecharLoja?: true } | { tipo: 'lojista'; nomeStand: string; nif: string };

export interface PedidoCodigo { entradaId: string; expiraEmSegundos: number; reenviarEmSegundos: number }
export interface Disponibilidade { emailLivre: boolean; nifLivre: boolean }
