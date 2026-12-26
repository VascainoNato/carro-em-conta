import { limpar, MARCAS } from '../config/marcas.ts';
import { lerMotor } from '../config/motores.ts';
import { classificar } from '../config/versoes.ts';
import type { AnuncioLido } from '../types/anuncio.types.ts';

const ORDEM = Object.keys(MARCAS).sort((a, b) => b.length - a.length);

/** Regra simples: marca conhecida + palavra seguinte. As versões difíceis ficam para a fase com IA. */
export function normalizar(a: AnuncioLido) {
  const t = limpar(a.titulo);
  const m = ORDEM.find(x => t === x || t.startsWith(x + ' '));
  const marca = a.marca ?? (m ? MARCAS[m]! : null);
  const p = m ? t.slice(m.length).trim().split(' ') : [];
  const base = a.modelo ?? (p[0] ? (['classe', 'serie', 'model', 'range', 'grand', 'santa'].includes(p[0]) && p[1] ? `${p[0]} ${p[1]}` : p[0]) : null);
  const { modelo, variante } = classificar(marca, base, a.titulo, a.combustivel);
  const chave = marca && modelo && a.ano && a.km ? [marca, modelo, a.ano, a.km, a.preco].join('|').toLowerCase() : null;
  return { marca, modelo, variante, versao: lerMotor(t), chave };
}
