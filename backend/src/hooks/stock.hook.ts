import { parse } from 'csv-parse/sync';
import type { MarcaCatalogo } from '../types/avaliacao.types.ts';
import type { PedidoViatura } from '../types/garagem.types.ts';

export interface CarroDoFicheiro { referencia: string; pedido: PedidoViatura & { loja: NonNullable<PedidoViatura['loja']> } }
export const COLUNAS_STOCK = 'referencia;marca;modelo;ano;km;combustivel;caixa;entrada;preco_compra;despesas;preco_anunciado;nome';

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const COMBUSTIVEIS: Record<string, string> = { diesel: 'diesel', gasoleo: 'diesel', gasolina: 'gasolina', hibrido: 'hibrido', eletrico: 'eletrico', electrico: 'eletrico', gpl: 'gpl' };
const CAIXAS: Record<string, string> = { manual: 'manual', automatica: 'automatica', automatico: 'automatica' };
/** "12.500,50 €" -> 12500.5. Um ponto seguido de três algarismos separa milhares. */
export function lerNumero(t = ''): number | null {
  const limpo = t.replace(/[€\s\u00a0]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return limpo === '' ? null : /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : NaN;
}
/** "2026-12-27", "27/12/2026" ou "27-12-2026". */
export function lerData(t = ''): string | null {
  const m = t.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/), p = t.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso = m ? m[0] : p ? `${p[3]}-${p[2]!.padStart(2, '0')}-${p[1]!.padStart(2, '0')}` : null;
  return iso && !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso) ? iso : null;
}

/** Lê tudo antes de se gravar alguma coisa. Uma marca ou um modelo que o catálogo não tem é um erro: não teria preço. */
export function lerCsvStock(texto: string, catalogo: MarcaCatalogo[], dia: string): { carros: CarroDoFicheiro[]; erros: string[] } {
  const linhas = parse(texto, { columns: (h: string[]) => h.map(x => normal(x).replace(/\s+/g, '_')), delimiter: [';', ',', '\t'], bom: true, skip_empty_lines: true, trim: true, relax_column_count: true }) as Record<string, string>[];
  const erros: string[] = [], vistas = new Set<string>(), carros = linhas.flatMap((l, i): CarroDoFicheiro[] => {
    const falhas: string[] = [], n = (campo: string, falta = false) => { const v = lerNumero(l[campo]); if (Number.isNaN(v) || (falta && v === null)) falhas.push(`${campo} "${l[campo] ?? ''}"`); return Number.isNaN(v) ? null : v; };
    const escolha = (campo: string, mapa: Record<string, string>) => { const t = normal(l[campo] ?? ''); if (t && !mapa[t]) falhas.push(`${campo} "${l[campo]}"`); return mapa[t] ?? null; };
    const marca = catalogo.find(m => normal(m.marca) === normal(l.marca ?? '')), modelo = marca?.modelos.find(m => normal(m.modelo) === normal(l.modelo ?? ''));
    if (!l.referencia) falhas.push('referencia em falta'); else if (vistas.has(l.referencia)) falhas.push(`referencia "${l.referencia}" repetida`);
    vistas.add(l.referencia ?? '');
    if (!marca) falhas.push(`marca "${l.marca ?? ''}"`); else if (!modelo) falhas.push(`modelo "${l.modelo ?? ''}"`);
    const entrada = l.entrada ? lerData(l.entrada) : dia;
    if (!entrada || entrada > dia) falhas.push(`entrada "${l.entrada}"`);
    const ano = n('ano', true), km = n('km'), precoCompra = n('preco_compra'), despesas = n('despesas'), anunciado = n('preco_anunciado'), combustivel = escolha('combustivel', COMBUSTIVEIS), caixa = escolha('caixa', CAIXAS);
    if (ano !== null && (!Number.isInteger(ano) || ano < 1950 || ano > Number(dia.slice(0, 4)) + 1)) falhas.push(`ano "${l.ano}"`);
    if (falhas.length) { erros.push(`Linha ${i + 2}: ${falhas.join(', ')}`); return []; }
    return [{ referencia: l.referencia!, pedido: { nome: l.nome?.slice(0, 60) || null, marca: marca!.marca, modelo: modelo!.modelo, ano: ano!, km: km && Math.round(km), combustivel, caixa, aviso: null, loja: { entradaEm: entrada!, precoCompra: precoCompra || null, despesas, objetivo: null, objetivoEm: 'euros', iva: true, custoDia: null, anunciado: anunciado || null } } }];
  });
  return { carros, erros };
}
