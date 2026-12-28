// A Vercel só reconhece este ficheiro se ele importar o express. E escolhia o api.ts em vez deste quando se chamava app.ts.
import 'express';
import { criarApp } from './api.ts';
import { criarPool } from './config/bd.ts';
import { eLocal, lerEnv } from './config/env.ts';
import { criarCorreio } from './correio/smtp.ts';
import { criarFicheiros } from './ficheiros/disco.ts';
import { criarMoradas } from './moradas/geoapi.ts';
import { criarRelatorios } from './relatorios/site.ts';
import { criarBoss, criarFila } from './fila/fila.ts';
import { trabalhar } from './fila/trabalhar.ts';
import { ligarCache } from './hooks/cache.hook.ts';
import { criarCentral } from './tempoReal/central.ts';
import { ligarChat } from './tempoReal/ligacao.ts';

const env = lerEnv();
const pool = criarPool(env.DATABASE_URL);
ligarCache(pool);
const central = criarCentral(), ficheiros = criarFicheiros(env.PASTA_CHAT), fila = criarFila(pool);
const correio = criarCorreio(env.SMTP_URL, env.CORREIO_DE), relatorios = criarRelatorios(env.SITE_URL);
const servidor = criarApp(pool, env.AMBIENTE, {
  correio, moradas: criarMoradas(), relatorios, fila, avisos: central.avisos, ficheiros, segredo: env.CODIGO_SEGREDO, siteUrl: env.SITE_URL, recuperacaoPara: env.RECUPERACAO_PARA, stockPara: env.STOCK_PARA ?? env.RECUPERACAO_PARA,
  partilhaStands: env.PARTILHA_STANDS ? env.PARTILHA_STANDS === 'sim' : eLocal(env.SITE_URL),
  cookieSeguro: env.SITE_URL.startsWith('https://'), proxyIndicaIp: env.PROXY_INDICA_IP === 'sim',
}).listen(env.PORTA, '127.0.0.1', erro => {
  if (erro) { console.error(erro.message); process.exit(1); }
  console.log(`API em http://localhost:${env.PORTA} (ambiente: ${env.AMBIENTE})`);
});
const chat = ligarChat(servidor, { db: pool, central, siteUrl: env.SITE_URL });

// Neste computador, este processo também trata da fila. Fora dele, é o "npm run fila", que tem de estar sempre ligado.
const trabalhador = eLocal(env.SITE_URL) ? criarBoss(pool, 'trabalhar').then(async b => { await trabalhar(b, { db: pool, correio, relatorios, segredo: env.CODIGO_SEGREDO, ficheiros, siteUrl: env.SITE_URL, avisos: central.avisos }); return b; })
  .catch(e => { console.error('A fila não arrancou. Corra "npm run bd".', e?.code ?? e?.message); return null; }) : null;

for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.once(sinal, () => { chat.fechar(); servidor.close(() => void Promise.all([fila.fechar(), trabalhador?.then(b => b?.stop({ graceful: true, timeout: 10_000 }))]).finally(() => pool.end())); });
