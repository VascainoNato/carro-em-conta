export type TipoConta = 'particular' | 'lojista';

export interface Concelho { codigo: string; nome: string; distrito: string }

export interface MoradaEntrada { rua: string; codigoPostal: string; localidade: string; concelho: string }

/** Dados do registo, guardados com o pedido de código até ele ser confirmado. */
export interface NovaConta { nome: string; morada: MoradaEntrada; termosVersao: string; termosAceitesEm: string }

export interface Conta {
  id: string; email: string; nome: string; tipo: TipoConta;
  morada: { rua: string; codigoPostal: string; localidade: string; concelho: Concelho };
  /** Só nas contas de lojista. */
  stand: { nome: string; nif: string; verificado: boolean } | null;
  criadaEm: string;
}

export type MudancaTipo = { tipo: 'particular' } | { tipo: 'lojista'; nomeStand: string; nif: string };

export interface PedidoCodigo { entradaId: string; expiraEmSegundos: number; reenviarEmSegundos: number }
export interface Disponibilidade { emailLivre: boolean; nifLivre: boolean }
