import { parse } from 'csv-parse/sync';
import { LIGACAO } from '../config/ligacoes.ts';
import type { AnuncioLido } from '../types/anuncio.types.ts';

/** Colunas: id;url;titulo;preco;ano;km;combustivel;caixa. Aceita ; ou , como separador. */
export function lerCsv(texto: string): AnuncioLido[] {
  const linhas = parse(texto, { columns: (h: string[]) => h.map(x => x.trim().toLowerCase()), delimiter: [';', ','], bom: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
  const n = (s?: string) => s ? Number(s.replace(/[^\d]/g, '')) || null : null;
  return linhas.map((l, i) => {
    const preco = n(l.preco);
    if (!l.id || !l.titulo || !preco) throw new Error(`Linha ${i + 2}: faltam id, titulo ou preco`);
    return { idExterno: l.id, url: LIGACAO.test(l.url ?? '') ? l.url! : '', titulo: l.titulo, preco, ano: n(l.ano), km: n(l.km), combustivel: l.combustivel || null, caixa: l.caixa || null };
  });
}
