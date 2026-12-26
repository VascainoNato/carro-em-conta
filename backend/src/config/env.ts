import { z } from 'zod';

const esquema = z.object({
  DATABASE_URL: z.string().min(1),
  AMBIENTE: z.enum(['real', 'qa']).default('real'),
  PORTA: z.coerce.number().int().positive().default(3333),
  SITE_URL: z.url(),
  SMTP_URL: z.string().regex(/^smtps?:\/\//, 'tem de começar por smtp:// ou smtps://'),
  CORREIO_DE: z.string().min(3),
  RECUPERACAO_PARA: z.email('tem de ser um email'),
  CODIGO_SEGREDO: z.string().min(32),
  PROXY_INDICA_IP: z.enum(['sim', 'nao']).default('nao'),
});

/** Lê e valida o .env. Falha no arranque, com o nome da variável, em vez de falhar a meio de um pedido. */
export function lerEnv(origem: NodeJS.ProcessEnv = process.env) {
  const r = esquema.safeParse(origem);
  if (!r.success) throw new Error(`.env inválido: ${r.error.issues.map(i => `${i.path.join('.')} (${i.message})`).join(', ')}`);
  return r.data;
}
