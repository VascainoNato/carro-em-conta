export interface Email { assunto: string; texto: string; html: string }
export interface Anexo { nome: string; tipo: string; dados: Buffer }
export interface Correio { enviar(m: Email & { para: string; responderPara?: string; anexos?: Anexo[] }): Promise<void> }
