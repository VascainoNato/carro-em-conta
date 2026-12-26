import cron from 'node-cron';
import { hoje, jaPassou } from '../config/datas.ts';
import { correr } from './cli.ts';

const HORA = process.env.HORA ?? '03:00';
/** Cada tentativa gasta pedidos, mesmo quando falha. */
const TENTATIVAS_POR_DIA = 2;
let ocupado = false, dia = '', tentativas = 0;

/** Vê se há recolhas por fazer hoje. Apanha também as que o Mac perdeu por estar desligado ou a dormir. */
async function verificar() {
  if (dia !== hoje()) { dia = hoje(); tentativas = 0; }
  if (ocupado || tentativas >= TENTATIVAS_POR_DIA || !jaPassou(HORA)) return;
  ocupado = true;
  try {
    if (await correr(['recolher-em-falta'])) { tentativas++; console.log(`${new Date().toISOString()} tentativa ${tentativas} terminada.`); }
  } catch (e) { tentativas++; console.error(e); } finally { ocupado = false; }
}
cron.schedule('*/10 * * * *', verificar);
console.log(`Recolha diária a partir das ${HORA} (Lisboa).`);
void verificar();
