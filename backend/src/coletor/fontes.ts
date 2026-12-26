import type { Ambiente } from '../config/ambiente.ts';
import type { FonteWeb } from '../types/coletor.types.ts';

// Nenhuma fonte tem ainda autorização assinada: as minutas estão por preencher.
// Quando houver documento, registar com: npm run autorizar -- <fonte> "<referência do documento>"
const ref = null;

// O OLX só mostra 25 páginas por pesquisa. Dividir por preço permite chegar a todos.
const faixas = [0, 1500, 2500, 3500, 4500, 5500, 6500, 7500, 8500, 9500, 10500, 11500, 12500, 13500, 14500, 15500, 17000, 18500, 20000, 22000, 24000, 27000, 30000, 35000, 42000, 55000, 80000, 2000000];
const olx = faixas.slice(0, -1).map((de, i) =>
  'https://www.olx.pt/carros-motos-e-barcos/carros/?page={pagina}'
  + `&search%5Bfilter_float_price%3Afrom%5D=${de}&search%5Bfilter_float_price%3Ato%5D=${faixas[i + 1]! - 1}`);

export const fontes: FonteWeb[] = [
  { nome: 'standvirtual', autorizacaoRef: ref, listagens: ['https://www.standvirtual.com/carros?page={pagina}'],
    linkAnuncio: /\/carros\/anuncio\/[^?#]*-ID([A-Za-z0-9]+)\.html/, maxPaginas: 2000, pausaMs: 2000 },
  { nome: 'piscapisca', autorizacaoRef: ref, listagens: ['https://www.piscapisca.pt/carros?page={pagina}'],
    linkAnuncio: /\/carros\/[a-z-]+\/[^/?#]+\/([A-Za-z0-9]{4,})(?:[?#]|$)/, maxPaginas: 3000, pausaMs: 2000 },
  { nome: 'olx', autorizacaoRef: ref, listagens: olx,
    linkAnuncio: /\/d\/anuncio\/[^?#]*-ID([A-Za-z0-9]+)\.html/, maxPaginas: 25, limiteDoSite: true, pausaMs: 2000 },
];

/** Fontes simuladas. Só falam com o servidor local, nunca com os sites reais. */
export const SERVIDOR_MOCK = 'http://127.0.0.1:3399';
const simulada = (nome: string, autorizacaoRef: string, caminho: string): FonteWeb => ({
  nome: `${nome}_mock`, autorizacaoRef, listagens: [`${SERVIDOR_MOCK}/${nome}${caminho}?page={pagina}`],
  linkAnuncio: fontes.find(f => f.nome === nome)!.linkAnuncio, maxPaginas: 100, pausaMs: 2000,
});
export const fontesSimuladas: FonteWeb[] = [
  simulada('standvirtual', 'SIM-QC-SV-001', '/carros'),
  simulada('piscapisca', 'SIM-QC-PP-001', '/carros'),
  simulada('olx', 'SIM-QC-OLX-001', '/carros-motos-e-barcos/carros/'),
];

export const fontesDoAmbiente = (a: Ambiente) => (a === 'qa' ? fontesSimuladas : fontes);
