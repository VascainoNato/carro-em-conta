import { z } from 'zod';

/** O segredo de QA começa assim, para nunca servir com contas verdadeiras. */
const PREFIXO_QA = 'qa-';
const LOCAIS = new Set(['localhost', '127.0.0.1', '[::1]']);
export const eLocal = (url: string) => URL.canParse(url) && LOCAIS.has(new URL(url).hostname);
const senhaDe = (url: string) => (URL.canParse(url) ? decodeURIComponent(new URL(url).password) : '');

const esquema = z.object({
  DATABASE_URL: z.string().min(1),
  AMBIENTE: z.enum(['real', 'qa']).default('real'),
  PORTA: z.coerce.number().int().positive().default(3333),
  /** O endereço público do site. É também por aqui que a API lhe pede os PDF: na Vercel, dois serviços não se podem ligar um ao outro nos dois sentidos. */
  SITE_URL: z.url(),
  SMTP_URL: z.string().regex(/^smtps?:\/\//, 'tem de começar por smtp:// ou smtps://'),
  CORREIO_DE: z.string().min(3),
  RECUPERACAO_PARA: z.email('tem de ser um email'),
  /** Quem recebe os ficheiros do stock. Sem ela, vão para RECUPERACAO_PARA. */
  STOCK_PARA: z.preprocess(v => v || undefined, z.email('tem de ser um email').optional()),
  /** Se os particulares podem partilhar consultas com stands. Sem ela, só neste computador: ao público, precisa primeiro de validação jurídica. */
  PARTILHA_STANDS: z.preprocess(v => v || undefined, z.enum(['sim', 'nao']).optional()),
  CODIGO_SEGREDO: z.string().min(32),
  /** Ficheiros do chat. Tem dados de quem usa o site: fora do git e fora da pasta pública. */
  PASTA_CHAT: z.string().min(1).default('ficheiros'),
  PROXY_INDICA_IP: z.enum(['sim', 'nao']).default('nao'),
}).superRefine((e, ctx) => {
  const falha = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (e.AMBIENTE === 'qa') {
    if (!e.CODIGO_SEGREDO.startsWith(PREFIXO_QA)) falha('CODIGO_SEGREDO', `em qa tem de começar por ${PREFIXO_QA}`);
    return;
  }
  if (e.CODIGO_SEGREDO.startsWith(PREFIXO_QA)) falha('CODIGO_SEGREDO', 'é o de qa: gere outro');
  if (!eLocal(e.DATABASE_URL) && ['', 'app'].includes(senhaDe(e.DATABASE_URL))) falha('DATABASE_URL', 'fora deste computador precisa de uma senha própria');
  if (eLocal(e.SITE_URL)) return;
  // Sem https, o cookie da sessão seguia à vista de todos.
  if (!e.SITE_URL.startsWith('https://')) falha('SITE_URL', 'fora deste computador tem de ser https');
  if (e.PROXY_INDICA_IP !== 'sim') falha('PROXY_INDICA_IP', 'com o site aberto ao público tem de ser "sim", com um proxy que escreva o X-Forwarded-For');
});

/** Lê e valida o .env. Falha no arranque, com o nome da variável, em vez de falhar a meio de um pedido. */
export function lerEnv(origem: NodeJS.ProcessEnv = process.env) {
  const r = esquema.safeParse(origem);
  if (!r.success) throw new Error(`.env inválido: ${r.error.issues.map(i => `${i.path.join('.')} (${i.message})`).join(', ')}`);
  return r.data;
}
