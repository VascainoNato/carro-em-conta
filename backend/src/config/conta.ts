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
/** O histórico guarda as mais recentes, e nenhuma com mais do que estes meses. O site e a política de privacidade dizem os mesmos números. */
export const CONSULTAS_POR_CONTA = 50;
export const CONSULTAS_MESES = 12;
/** Data da versão dos termos que a pessoa aceita. Mudar quando os termos do site mudarem. */
export const TERMOS_VERSAO = '2026-12-25';
/** Pedidos por hora de cada IP, quando o proxy o indica. */
export const PEDIDOS_CODIGO_POR_IP = 20;
export const TENTATIVAS_ENTRAR_POR_IP = 60;
export const MORADAS_POR_IP = 60;
/** Baixo de propósito: a resposta diz se um email ou NIF tem conta. */
export const DISPONIBILIDADE_POR_IP = 30;
export const RECUPERACOES_POR_IP = 5;
/** Segundos entre dois pedidos de recuperação da mesma conta, e quantos pode haver por dia. */
export const RECUPERACAO_ESPERA = 60;
export const RECUPERACOES_POR_DIA = 3;
