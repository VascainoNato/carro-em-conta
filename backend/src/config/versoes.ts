import { limpar } from './marcas.ts';

/**
 * Versões e desportivos lidos do título, sempre com a mesma forma na TheCarApi: "MARCA MODELO VERSÃO motor potência acabamento".
 * Um desportivo é um modelo à parte ("golf gti"). Uma versão fica dentro do modelo ("serie 3", versão "320d"), para se poder escolher uma ou todas.
 * O que o título não diz, ou não bate certo com a potência, fica no modelo e sem versão.
 */
interface Desportivo { marca: string; modelo: string; nome: string; /** Abaixo desta potência é outra versão com o nome ou o kit. */ cv: number; diesel?: true; /** Como vem no título, quando não é "modelo nome". */ escrito?: string }
const audi = (serie: number, carrocarias: string[], cvS: number, cvRs: number | null, diesel?: true): Desportivo[] => carrocarias.flatMap(c => {
  const modelo = `a${serie}${c && ` ${c}`}`;
  return [{ marca: 'Audi', modelo, nome: `s${serie}`, cv: cvS, ...(diesel && { diesel }) }, ...(cvRs ? [{ marca: 'Audi', modelo, nome: `rs${serie}`, cv: cvRs }] : [])];
});
/** Só entram os que têm anúncios nossos e custam pelo menos 1,3 vezes o normal do mesmo modelo e ano (medido em 26/12/2026). */
const DESPORTIVOS: Desportivo[] = [
  { marca: 'Volkswagen', modelo: 'golf', nome: 'gti', cv: 105 }, { marca: 'Volkswagen', modelo: 'golf', nome: 'r32', cv: 230 }, { marca: 'Volkswagen', modelo: 'golf', nome: 'r', cv: 250 }, { marca: 'Volkswagen', modelo: 'golf sw', nome: 'r', cv: 250 },
  { marca: 'Volkswagen', modelo: 'polo', nome: 'gti', cv: 120 },
  { marca: 'Renault', modelo: 'clio', nome: 'rs', cv: 165 }, { marca: 'Renault', modelo: 'megane', nome: 'rs', cv: 180 },
  { marca: 'Peugeot', modelo: '208', nome: 'gti', cv: 190 }, { marca: 'Peugeot', modelo: '308', nome: 'gti', cv: 190 },
  { marca: 'Seat', modelo: 'ibiza', nome: 'cupra', cv: 150 },
  { marca: 'Seat', modelo: 'leon', nome: 'cupra', cv: 180 }, { marca: 'Seat', modelo: 'leon st', nome: 'cupra', cv: 180 },
  { marca: 'Opel', modelo: 'corsa', nome: 'opc', cv: 180 }, { marca: 'Opel', modelo: 'astra', nome: 'opc', cv: 200 },
  // O S4, o S5, o S6 e o SQ5 também existem a gasóleo.
  ...audi(1, ['', 'sportback'], 200, null), ...audi(3, ['', 'sportback', 'berline'], 200, 330), ...audi(4, ['', 'avant'], 250, 250, true), ...audi(5, ['', 'sportback'], 300, 400, true), ...audi(6, ['', 'avant'], 340, 400, true),
  { marca: 'Audi', modelo: 'q3', nome: 'rs', cv: 300, escrito: 'rs q3' }, { marca: 'Audi', modelo: 'q5', nome: 'sq5', cv: 300, diesel: true, escrito: 'sq5' },
  { marca: 'Ford', modelo: 'focus', nome: 'rs', cv: 200 },
  { marca: 'Honda', modelo: 'civic', nome: 'type r', cv: 180 },
  { marca: 'Toyota', modelo: 'yaris', nome: 'gr', cv: 250 },
  { marca: 'Hyundai', modelo: 'i20', nome: 'n', cv: 200 }, { marca: 'Hyundai', modelo: 'i30', nome: 'n', cv: 240 },
  // Os RS a gasóleo são a maioria e também custam mais.
  { marca: 'Skoda', modelo: 'octavia', nome: 'rs', cv: 165, diesel: true }, { marca: 'Skoda', modelo: 'octavia combi', nome: 'rs', cv: 165, diesel: true },
];
const CV_AMG = 290;

/** A primeira potência escrita depois da versão. A cilindrada tem ponto e os números pequenos são edições. */
const lerCv = (t: string) => Number(t.replace(/\b\d+\.\d+\b/g, ' ').match(/\b([5-9]\d|[1-7]\d\d)\b/)?.[0] ?? 0);
/** Sem potência no anúncio, vale o nome. */
const chega = (resto: string, cv: number) => { const lido = lerCv(resto); return !lido || lido >= cv; };

const SERIE = /^serie ([1-8])( touring)?$/;
const CLASSE = /^classe ([a-z])$/;
/** O que vem depois da marca e do modelo. "R LINE", "ST LINE" e "GR SPORT" são acabamentos. */
const depoisDe = (t: string, escrito: string) => t.match(new RegExp(`\\b${escrito}\\b(?! (?:line|sport line|sport)\\b)(.*)`))?.[1];

/** Terminações antigas da BMW: "318 tds" era a gasóleo e "318 is" a gasolina. */
const LETRAS: Record<string, string> = { d: 'd', td: 'd', tds: 'd', cd: 'd', i: 'i', is: 'i', ci: 'i', ti: 'i', e: 'e' };
const PELO_COMBUSTIVEL: Record<string, string> = { diesel: 'd', gasolina: 'i', hibrido: 'e' };

function versaoBmw(t: string, serie: string, combustivel: string | null): string | null {
  const m = t.match(/\bseries (?:touring )?(m?)([1-8])(\d\d) ?(tds|td|cd|ci|is|ti|d|i|e)?\b(.*)/);
  if (!m) return null;
  const [, desportivo, , numero, letra, resto] = m;
  // "1 SERIES 170" é a potência: sem letra, só conta com o motor logo a seguir.
  if (m[2] !== serie || (!letra && !/^ ?\d\.\d\b/.test(resto!))) return null;
  const l = letra ? LETRAS[letra] : PELO_COMBUSTIVEL[combustivel ?? ''];
  return l ? `${desportivo}${serie}${numero}${l}` : null;
}
function versaoMercedes(t: string, letra: string, combustivel: string | null): string | null {
  const m = t.match(new RegExp(`\\bclass ${letra} ?(\\d{3}) ?(de|e|d|cdi)?\\b(.*)`));
  if (!m) return null;
  // O 300 de é o híbrido de ficha a gasóleo, e os anúncios trocam-lhe o combustível.
  if (m[2] === 'de') return m[1] === '300' ? '300 de' : null;
  // O A 250 com motor 1.3 é sempre o híbrido de ficha, mesmo quando o anúncio diz gasolina.
  if (m[2] === 'e' || (m[1] === '250' && /\b1\.3\b/.test(m[3]!))) return `${m[1]} e`;
  return combustivel === 'diesel' || m[2] ? `${m[1]} d` : combustivel === 'gasolina' ? m[1]! : null;
}

export function classificar(marca: string | null, modelo: string | null, titulo: string, combustivel: string | null): { modelo: string | null; variante: string | null } {
  if (!marca || !modelo) return { modelo, variante: null };
  const t = limpar(titulo);
  const serie = marca === 'BMW' ? modelo.match(SERIE) : null, classe = marca === 'Mercedes-Benz' ? modelo.match(CLASSE)?.[1] : null;
  if (serie) {
    // Os M3 custam o triplo. Um M340i ou um "M Sport" não são M3.
    if (new RegExp(`\\bm${serie[1]}\\b`).test(t)) return { modelo: `m${serie[1]}${serie[2] ?? ''}`, variante: null };
    return { modelo, variante: versaoBmw(t, serie[1]!, combustivel) };
  }
  if (classe) {
    const amg = t.match(new RegExp(`\\bclass ${classe} ?(35|43|45|53|55|63)\\b(.*)`));
    if (amg) return { modelo: combustivel !== 'diesel' && chega(amg[2]!, CV_AMG) ? `${classe} ${amg[1]} amg` : modelo, variante: null };
    return { modelo, variante: versaoMercedes(t, classe, combustivel) };
  }
  const d = DESPORTIVOS.find(x => {
    const resto = x.marca === marca && x.modelo === modelo && (x.diesel || combustivel !== 'diesel') ? depoisDe(t, x.escrito ?? `${x.modelo} ${x.nome}`) : undefined;
    return resto !== undefined && chega(resto, x.cv);
  });
  return { modelo: d ? `${modelo} ${d.nome}` : modelo, variante: null };
}

/** "serie 3" + "320d" -> "serie 3 320d": é este o modelo que a API recebe e devolve. */
export const juntarVersao = (modelo: string, variante: string | null) => (variante ? `${modelo} ${variante}` : modelo);
export function separarVersao(completo: string): { modelo: string; variante: string | null } {
  const m = completo.toLowerCase().trim().match(/^(serie [1-8](?: touring)?) (m?\d{3}[die])$|^(classe [a-z]) (\d{3}(?: (?:de|d|e))?)$/);
  return m ? { modelo: (m[1] ?? m[3])!, variante: (m[2] ?? m[4])! } : { modelo: completo, variante: null };
}

const partes = (v: string) => { const m = v.match(/^m?(\d{3}) ?(de|[die]?)$/); return m ? { numero: Number(m[1]), letra: m[2]!, bmw: !v.includes(' ') && m[2] !== '' } : null; };
/** Um 318d está perto de um 320d, e um A 180 de um A 200. Mais longe já é outro carro. */
const PERTO = { bmw: 5, mercedes: 20 };
/** As versões que se podem juntar quando há poucos carros: o mesmo combustível, da mais parecida para a menos. */
export function versoesProximas(variante: string, todas: string[]): string[] {
  const alvo = partes(variante);
  if (!alvo) return [];
  return [...new Set(todas)].flatMap(v => {
    const p = partes(v), longe = p ? Math.abs(p.numero - alvo.numero) : Infinity;
    return v !== variante && p?.letra === alvo.letra && longe <= (alvo.bmw ? PERTO.bmw : PERTO.mercedes) ? [{ v, longe }] : [];
  }).sort((a, b) => a.longe - b.longe || a.v.localeCompare(b.v)).map(x => x.v);
}

/** "320d" na Série 3, "A 180 d" na Classe A. */
export const nomeVersao = (modelo: string, variante: string) => { const c = modelo.match(CLASSE)?.[1]; return c ? `${c.toUpperCase()} ${variante}` : variante.replace(/^m/, 'M'); };
export const nomeFamilia = (modelo: string) => modelo.replace(/^serie/, 'Série').replace(/^classe (.)/, (_, l: string) => `Classe ${l.toUpperCase()}`).replace('touring', 'Touring');
export const ordemVersao = (variante: string) => { const p = partes(variante); return p ? p.numero * 10 + ['', 'd', 'i', 'e', 'de'].indexOf(p.letra) : 9999; };
