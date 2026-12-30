/** Quem entrou numa loja por convite. */
export type FuncaoEquipa = "vendedor" | "gerente";
/** O lojista criou a loja; os outros dois entraram nela por convite. */
export type TipoConta = "particular" | "lojista" | FuncaoEquipa;
/** O que cada função pode fazer. É a API que decide (backend/src/config/permissoes.ts): aqui só se escolhe o que mostrar. */
export type Permissao = "consultas:proprias" | "conta:editar" | "conta:tipo" | "loja:editar" | "colaboradores:gerir" | "colaboradores:funcoes" | "consultas:loja" | "chat:usar" | "chat:conversar" | "chat:grupos"
  | "processos:usar" | "processos:decidir" | "quadro:editar" | "garagem:usar" | "mercado:ver" | "resumo:receber" | "stock:gerir" | "solicitacoes:fazer" | "solicitacoes:gerir" | "solicitacoes:atender";

export interface Concelho { codigo: string; nome: string; distrito: string }
/** O que se sabe a partir do código postal. Pode ter várias ruas, ou nenhuma, e nunca traz o número da porta. */
export interface MoradaPostal { codigoPostal: string; localidade: string; concelho: Concelho; ruas: string[] }
export interface MoradaEntrada { rua: string; codigoPostal: string; localidade: string; concelho: string }

/** O que se envia para criar conta. Todas começam como particulares (ver backend/CONTA.md). */
export interface NovaConta { nome: string; email: string; morada: MoradaEntrada; aceitaTermos: true }
export interface NovoStand { nomeStand: string; nif: string }

/** A morada vai sempre completa. */
export interface AlteracaoConta { nome?: string; morada?: MoradaEntrada }

/** Se o email e o NIF ainda não têm conta. Sem NIF no pedido, "nifLivre" vem a true. */
export interface Disponibilidade { emailLivre: boolean; nifLivre: boolean }

export interface Conta {
  id: string; email: string; nome: string; tipo: TipoConta;
  morada: { rua: string; codigoPostal: string; localidade: string; concelho: Concelho };
  /** Só nas contas de profissional. */
  stand: { nome: string; nif: string; verificado: boolean } | null;
  /** A loja do lojista e da equipa dele. */
  loja: { id: string; nome: string } | null;
  permissoes: Permissao[];
  criadaEm: string;
}

/** O código segue por email. O "entradaId" diz a que pedido ele pertence. */
export interface PedidoCodigo { entradaId: string; expiraEmSegundos: number; reenviarEmSegundos: number }

/** Um código já enviado: o que o pediu, a resposta da API e quando chegou. */
export interface Enviado<D> { dados: D; pedido: PedidoCodigo; em: number; repetido: boolean }

export type PassoRegisto = "dados" | "morada" | "codigo";

/** O ecrã do código, igual para entrar e para criar conta. */
export interface VistaCodigo {
  codigo: string; erro: string | null; aviso: string | null; falhas: number;
  /** Segundos até se poder pedir outro. */
  faltam: number;
  /** Segundos até a API voltar a aceitar códigos, depois de muitos errados. */
  pausa: number;
  aConfirmar: boolean; aReenviar: boolean;
  escrever: (texto: string) => void; confirmar: () => void; reenviar: () => void;
}
