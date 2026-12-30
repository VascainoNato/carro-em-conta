import { readFile } from 'node:fs/promises';
import { criarPool } from '../config/bd.ts';
import { lerEnv } from '../config/env.ts';
import { hoje } from '../config/datas.ts';
import { criarFila } from '../fila/fila.ts';
import { COLUNAS_STOCK, lerCsvStock } from '../hooks/stock.hook.ts';
import { envioComLoja, listarPorTratar } from '../models/stock.model.ts';
import { catalogo } from '../services/avaliacao.service.ts';
import { carregarNaGaragem } from '../services/garagem.service.ts';
import { marcarEnvio } from '../services/stock.service.ts';

const USO = `Uso:
  npm run stock                                  mostra os ficheiros por tratar
  npm run stock -- tratar <id>                   a loja vê "Em tratamento"
  npm run stock -- carregar <id> ficheiro.csv    põe os veículos na garagem da loja
  npm run stock -- concluir <id>                 a loja vê "Concluído" e recebe um email
Colunas do CSV: ${COLUNAS_STOCK}`;

/** Para a equipa do TabelAuto tratar os ficheiros que as lojas enviam. */
const pool = criarPool(lerEnv().DATABASE_URL), fila = criarFila(pool);
// Quem estiver com o site aberto só vê o aviso quando o atualizar: este processo não tem ligação ao tempo real.
const ctx = { db: pool, fila, avisos: { enviar: () => {} } };
try {
  const [comando, id, ficheiro] = process.argv.slice(2);
  if (!comando) { const lista = await listarPorTratar(pool); if (lista.length) console.table(lista); else console.log('Nada por tratar.'); }
  else if (!id || !['tratar', 'carregar', 'concluir'].includes(comando) || (comando === 'carregar' && !ficheiro)) throw new Error(USO);
  else if (comando === 'carregar') {
    const envio = await envioComLoja(pool, id);
    if (!envio) throw new Error('Este envio não existe.');
    const { carros, erros } = lerCsvStock(await readFile(ficheiro!, 'utf8'), await catalogo(pool), hoje());
    // Tudo ou nada: metade de um ficheiro carregado é difícil de acertar depois.
    if (erros.length) throw new Error(`Nada foi carregado. Corrija o ficheiro:\n${erros.join('\n')}`);
    const { novos, atualizados } = await carregarNaGaragem(pool, envio.loja, carros);
    console.log(`${novos} veículos novos e ${atualizados} atualizados. Os que já estavam na garagem e não vêm no ficheiro ficaram como estavam.`);
  } else console.log((await marcarEnvio(ctx, id, comando === 'tratar' ? 'tratamento' : 'concluido')).estado);
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await fila.fechar(); await pool.end(); }
