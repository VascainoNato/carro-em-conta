// A Vercel só reconhece este ficheiro se ele importar o express. E escolhia o api.ts em vez deste quando se chamava app.ts.
import 'express';
import { criarApp } from './api.ts';
import { criarPool } from './config/bd.ts';
import { lerEnv } from './config/env.ts';
import { criarCorreio } from './correio/smtp.ts';
import { criarFicheiros } from './ficheiros/disco.ts';
import { criarMoradas } from './moradas/geoapi.ts';
import { criarRelatorios } from './relatorios/site.ts';
import { limparAnexos } from './services/chat.service.ts';
import { limparExpirados } from './services/sessao.service.ts';
import { criarCentral } from './tempoReal/central.ts';
import { ligarChat } from './tempoReal/ligacao.ts';

const env = lerEnv();
const pool = criarPool(env.DATABASE_URL);
const central = criarCentral(), ficheiros = criarFicheiros(env.PASTA_CHAT);
const servidor = criarApp(pool, env.AMBIENTE, {
  correio: criarCorreio(env.SMTP_URL, env.CORREIO_DE), moradas: criarMoradas(), relatorios: criarRelatorios(env.SITE_INTERNO_URL ?? env.SITE_URL), avisos: central.avisos, ficheiros, segredo: env.CODIGO_SEGREDO, siteUrl: env.SITE_URL, recuperacaoPara: env.RECUPERACAO_PARA,
  cookieSeguro: env.SITE_URL.startsWith('https://'), proxyIndicaIp: env.PROXY_INDICA_IP === 'sim',
}).listen(env.PORTA, '127.0.0.1', erro => {
  if (erro) { console.error(erro.message); process.exit(1); }
  console.log(`API em http://localhost:${env.PORTA} (ambiente: ${env.AMBIENTE})`);
});
const chat = ligarChat(servidor, { db: pool, central, siteUrl: env.SITE_URL });

// Dados de registos por confirmar e sessões velhas não ficam guardados, mesmo sem visitas.
setInterval(() => Promise.all([limparExpirados(pool), limparAnexos(pool, ficheiros)]).catch(e => console.error('Limpeza falhou:', e?.code ?? e?.message)), 600_000).unref();

for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.once(sinal, () => { chat.fechar(); servidor.close(() => void pool.end()); });
