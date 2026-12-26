import type { Perfil } from "./simulacao.types";

export type MotivoRecuperacao = "sem-acesso" | "mudou-emprego" | "email-errado" | "conta-usada" | "outro";
export type IdadeConta = "menos-1-mes" | "1-a-6-meses" | "mais-6-meses" | "nao-sei";

/** O que se envia para uma pessoa confirmar se a conta é de quem a pede. */
export interface PedidoRecuperacao {
  emailConta: string; emailNovo: string; nome: string; tipo: Perfil; nomeStand?: string; nif?: string; codigoPostal: string;
  motivo: MotivoRecuperacao; criada: IdadeConta; mensagem: string;
}
export type PassoRecuperacao = "conta" | "caso";
