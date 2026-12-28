import { criarPool } from '../config/bd.ts';
import { lerEnv } from '../config/env.ts';
import { criarCorreio } from '../correio/smtp.ts';
import { criarFicheiros } from '../ficheiros/disco.ts';
import { criarRelatorios } from '../relatorios/site.ts';
import { criarBoss } from './fila.ts';
import { trabalhar } from './trabalhar.ts';

/** "npm run fila": trata do que a API deixou para depois. Tem de estar sempre ligado; se parar, os trabalhos ficam à espera. */
const env = lerEnv(), pool = criarPool(env.DATABASE_URL), boss = await criarBoss(pool, 'trabalhar');
await trabalhar(boss, { db: pool, correio: criarCorreio(env.SMTP_URL, env.CORREIO_DE), relatorios: criarRelatorios(env.SITE_URL), segredo: env.CODIGO_SEGREDO, ficheiros: criarFicheiros(env.PASTA_CHAT), siteUrl: env.SITE_URL });
console.log(`Fila a trabalhar (ambiente: ${env.AMBIENTE})`);

// Acaba os PDF que tem a meio antes de sair.
for (const sinal of ['SIGINT', 'SIGTERM'] as const) process.once(sinal, () => void boss.stop({ graceful: true, timeout: 60_000 }).then(() => pool.end()));
