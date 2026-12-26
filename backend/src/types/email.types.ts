export interface Email { assunto: string; texto: string; html: string }
export interface Correio { enviar(m: Email & { para: string; responderPara?: string }): Promise<void> }
