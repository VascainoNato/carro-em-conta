import { somarDias } from '../config/datas.ts';
import { MINIMO_ANUNCIOS, MINIMO_SAIDAS } from '../config/regras.ts';
import { DIAS_PARA_SAIDAS, LINHAS_POR_LISTA, MINIMO_NA_ZONA, MINIMO_PARADOS } from '../config/zona.ts';
import { LISTAS_ZONA, type GrupoZona, type Historico, type Janela, type LinhaZona, type ListaZona } from '../types/zona.types.ts';

const mudou = (l: LinhaZona) => (l.antes && l.mediana ? (l.mediana - l.antes) / l.antes : 0);
const comparavel = (l: LinhaZona) => l.anuncios >= MINIMO_ANUNCIOS && mudou(l) !== 0, saiu = (l: LinhaZona) => l.saidas >= MINIMO_SAIDAS && l.diasSair !== null;
const maisRapido = (a: LinhaZona, b: LinhaZona) => a.diasSair! - b.diasSair! || b.saidas - a.saidas;
/** Quem entra em cada lista e por que ordem. "parado" e "saidas" só dizem alguma coisa com dias de recolha suficientes. */
const REGRAS: Record<ListaZona, { entra: (l: LinhaZona) => boolean; ordem: (a: LinhaZona, b: LinhaZona) => number; dias?: (janela: Janela) => number }> = {
  mais: { entra: l => l.anuncios >= MINIMO_NA_ZONA, ordem: (a, b) => b.anuncios - a.anuncios },
  menos: { entra: l => l.anuncios >= MINIMO_NA_ZONA, ordem: (a, b) => a.anuncios - b.anuncios || b.saidas - a.saidas },
  depressa: { entra: saiu, ordem: maisRapido, dias: () => DIAS_PARA_SAIDAS },
  // Hoje há menos à venda do que os que saíram durante a janela.
  'pouca-oferta': { entra: l => saiu(l) && l.anuncios < l.saidas, ordem: maisRapido, dias: () => DIAS_PARA_SAIDAS },
  parados: { entra: l => l.anuncios >= MINIMO_PARADOS && !!l.parado, ordem: (a, b) => b.parado! - a.parado!, dias: () => DIAS_PARA_SAIDAS },
  subidas: { entra: l => comparavel(l) && mudou(l) > 0, ordem: (a, b) => mudou(b) - mudou(a), dias: j => j },
  descidas: { entra: l => comparavel(l) && mudou(l) < 0, ordem: (a, b) => mudou(a) - mudou(b), dias: j => j },
};
const nome = (l: LinhaZona) => `${l.marca} ${l.modelo}`;
/** O primeiro dia com recolhas suficientes, ou null se já as há. */
export function faltaAte({ inicio, fim }: Historico, dias: number): string | null {
  if (!inicio || !fim) return null;
  const dia = somarDias(inicio, dias - 1);
  return dia <= fim ? null : dia;
}
export const montarListas = (linhas: LinhaZona[], h: Historico, janela: Janela, limite = LINHAS_POR_LISTA): GrupoZona[] => LISTAS_ZONA.map(lista => {
  const r = REGRAS[lista], disponivelEm = r.dias ? faltaAte(h, r.dias(janela)) : null;
  return { lista, disponivelEm, linhas: disponivelEm ? [] : linhas.filter(r.entra).sort((a, b) => r.ordem(a, b) || nome(a).localeCompare(nome(b), 'pt')).slice(0, limite) };
});
