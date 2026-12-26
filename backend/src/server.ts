import { criarApp } from './app.ts';
import { criarPool } from './config/bd.ts';
import { lerEnv } from './config/env.ts';
import { criarCorreio } from './correio/smtp.ts';
import { criarMoradas } from './moradas/geoapi.ts';
import { criarRelatorios } from './relatorios/site.ts';
import { limparExpirados } from './services/sessao.service.ts';

const env = lerEnv();
const pool = criarPool(env.DATABASE_URL);
const servidor = criarApp(pool, env.AMBIENTE, {
  correio: criarCorreio(env.SMTP_URL, env.CORREIO_DE), moradas: criarMoradas(), relatorios: criarRelatorios(env.SITE_URL), segredo: env.CODIGO_SEGREDO, recuperacaoPara: env.RECUPERACAO_PARA,
  cookieSeguro: env.SITE_URL.startsWith('https://'), proxyIndicaIp: env.PROXY_INDICA_IP === 'sim',
}).listen(env.PORTA, '127.0.0.1', erro => {
  if (erro) { console.error(erro.message); process.exit(1); }
  console.log(`API em http://localhost:${env.PORTA} (ambiente: ${env.AMBIENTE})`);
});

// Dados de registos por confirmar e sessões velhas não ficam guardados, mesmo sem visitas.
setInterval(() => limparExpirados(pool).catch(e => console.error('Limpeza falhou:', e?.code ?? e?.message)), 600_000).unref();

for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.once(sinal, () => servidor.close(() => void pool.end()));
