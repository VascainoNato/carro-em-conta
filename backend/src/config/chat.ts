import type { TipoAnexo } from '../types/chat.types.ts';

const MB = 1024 * 1024;
export const TEXTO_MAXIMO = 4000;
export const MENSAGENS_POR_PAGINA = 40;
export const MENSAGENS_POR_MINUTO = 60;
export const ANEXOS_POR_HORA = 120;
export const ANEXO_BYTES: Record<TipoAnexo, number> = { imagem: 10 * MB, audio: 10 * MB, video: 50 * MB, documento: 20 * MB };
/** Tudo o que uma loja tem guardado no chat. */
export const LOJA_BYTES = 2048 * MB;
/** O que um particular pode ter guardado no chat de uma loja, para não lhe gastar o espaço. */
export const CLIENTE_BYTES = 100 * MB;
/** Horas até apagar um ficheiro que chegou mas nunca seguiu numa mensagem. */
export const ANEXO_SOLTO_HORAS = 24;

/** Segundos entre sinais. O proxy do Next corta uma ligação parada há 30. */
export const SINAL_SEGUNDOS = 25;
export const LIGACOES_POR_CONTA = 8;
/** O navegador só envia "a escrever": mais do que isto não é o nosso site. */
export const LIGACAO_BYTES = 1024;
export const LIGACAO_POR_MINUTO = 60;
