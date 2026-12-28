import { fileURLToPath } from 'node:url';
import { createTransport } from 'nodemailer';
import type { Correio } from '../types/email.types.ts';

/** Vão dentro do email: o Gmail e o Outlook não mostram SVG. Os .svg ao lado são os originais dos .png. */
const IMAGENS = ['stand', 'garagem', 'mercado', 'estrelas'].map(cid => ({
  cid, filename: `${cid}.png`, contentType: 'image/png', contentDisposition: 'inline' as const, path: fileURLToPath(new URL(`./imagens/${cid}.png`, import.meta.url)),
}));

/** Em desenvolvimento pode apontar para o Mailpit, que mostra os emails em http://localhost:8025 e não envia nada para fora. */
export function criarCorreio(url: string, de: string): Correio {
  // Há quem espere pela resposta no site: sem estes limites, um servidor parado prendia o pedido dois minutos.
  const transporte = createTransport({ url, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
  return {
    enviar: async ({ para, responderPara, assunto, texto, html, anexos = [] }) => {
      await transporte.sendMail({ from: de, to: para, replyTo: responderPara, subject: assunto, text: texto, html, attachments: [...IMAGENS.filter(i => html.includes(`cid:${i.cid}"`)), ...anexos.map(a => ({ filename: a.nome, contentType: a.tipo, content: a.dados }))] });
    },
  };
}
