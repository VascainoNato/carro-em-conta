/** Regras das contas e da entrada com código. */
export const CODIGO_MINUTOS = 10;
export const CODIGO_TENTATIVAS = 5;
/** Segundos entre dois códigos para o mesmo email. */
export const CODIGO_ESPERA = 60;
export const CODIGOS_POR_HORA = 5;
export const CODIGOS_POR_DIA = 10;
/** Tantos códigos errados neste tempo, somando todos os do mesmo email, param o login dele. */
export const PAUSA_ERROS = 10;
export const PAUSA_JANELA_MINUTOS = 60;
export const PAUSA_MINUTOS = 15;
export const SESSAO_DIAS = 30;
/** Quantos dias funciona um link partilhado. */
export const PARTILHA_DIAS = 90;
/** Segundos sem mexer na calculadora até se enviar o PDF das contas por email. */
export const CALCULADORA_PAUSA = 30;
/** Se o envio do PDF falhar: tentativas ao todo, e segundos até à segunda. A espera duplica em cada uma, até perto de um quarto de hora ao todo. */
export const RELATORIO_TENTATIVAS = 6;
export const RELATORIO_REPETIR_APOS = 30;
/** PDF enviados por conta e por hora, para um programa com sessão não gastar o serviço de email. */
export const RELATORIOS_POR_HORA = 60;
/** Dias em que o convite para entrar numa loja serve, e segundos entre dois envios para o mesmo email. */
export const CONVITE_DIAS = 7;
export const CONVITE_ESPERA = 60;
export const CONVITES_POR_DIA = 30;
/** Quantos avisos o sino mostra, e quantos dias ficam guardados. */
export const NOTIFICACOES_NO_SINO = 20;
export const NOTIFICACOES_DIAS = 90;
/** Com o dono e os convites por aceitar. */
export const PESSOAS_POR_LOJA = 50;
/** Data da versão dos termos que a pessoa aceita. Mudar quando os termos do site mudarem. */
export const TERMOS_VERSAO = '2026-12-30';
/** Pedidos por hora de cada IP, quando o proxy o indica. */
export const PEDIDOS_CODIGO_POR_IP = 20;
/** Sem IP fiável, o limite é um só para todos: este número de vezes o de um IP. */
export const SEM_IP_VEZES = 20;
export const TENTATIVAS_ENTRAR_POR_IP = 60;
export const MORADAS_POR_IP = 60;
/** Quanto tempo uma consulta feita sem sessão espera por quem a fez, e quantas pode guardar cada IP por hora. */
export const PENDENTE_DIAS = 7;
export const PENDENTES_POR_IP = 60;
/** Anúncios que se podem ler por hora, com ou sem sessão. */
export const ANUNCIOS_POR_IP = 60;
/** Baixo de propósito: a resposta diz se um email ou NIF tem conta. */
export const DISPONIBILIDADE_POR_IP = 30;
export const CONVITES_POR_IP = 60;
export const RECUPERACOES_POR_IP = 5;
/** Segundos entre dois pedidos de recuperação da mesma conta, e quantos pode haver por dia. */
export const RECUPERACAO_ESPERA = 60;
export const RECUPERACOES_POR_DIA = 3;
