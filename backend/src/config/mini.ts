import { limpar } from './marcas.ts';

const CARROCARIAS = ['countryman', 'clubman', 'cabrio', 'coupe', 'paceman', 'aceman', 'roadster'];
/** Um John Cooper Works de fábrica tem pelo menos isto. Abaixo, é outra versão com o kit estético. */
const POTENCIA_JCW = 190;
const POTENCIA_ONE = 102;
const POTENCIA_S = 160;
export const SEM_VERSAO = 'versao nao indicada';

/** Confirma a versão do título com o combustível e a potência. null quando não bate certo ou não vem escrita. */
function lerVersao(t: string, combustivel: string | null): string | null {
  const potencia = Number(t.replace(/\b\d\.\d\b/g, ' ').match(/\b\d{2,3}\b/)?.[0] ?? 0);
  if (/\b(works|jcw)\b/.test(t)) return potencia >= POTENCIA_JCW && combustivel !== 'diesel' ? 'john cooper works' : null;
  const eletrificado = combustivel === 'hibrido' || combustivel === 'eletrico';
  const letra = t.match(/\bcooper (sd|se|s|d|e)\b/)?.[1] ?? (/\bcooper\b/.test(t) ? '' : null);
  if (letra === null) return !/\bone\b/.test(t) || eletrificado ? null : combustivel === 'diesel' ? 'one d' : 'one';
  const desportivo = letra.startsWith('s');
  if (combustivel === 'diesel') return letra === 'se' || letra === 'e' ? null : desportivo ? 'cooper sd' : 'cooper d';
  if (eletrificado) return letra.endsWith('d') ? null : desportivo ? 'cooper se' : combustivel === 'eletrico' ? 'cooper e' : null;
  // O Countryman SE é híbrido de ficha, mas aparece muitas vezes como gasolina.
  if (letra === 'se' && /\bcountryman\b/.test(t)) return 'cooper se';
  if (combustivel === 'gasolina' && letra && letra !== 's') return null;
  // O 1.5 a gasolina nunca foi Cooper S: são híbridos mal classificados.
  if (letra === 's' && /\b1\.5\b/.test(t)) return null;
  // O 1.4 e os motores a gasolina até 102 cv são do One, mesmo quando o anúncio diz Cooper.
  if (!letra && combustivel === 'gasolina' && (/\b1\.4\b/.test(t) || (potencia > 0 && potencia <= POTENCIA_ONE))) return 'one';
  // Um 1.6 com esta potência é um Cooper S, mas o anúncio não o diz.
  if (!letra && combustivel === 'gasolina' && /\b1\.6\b/.test(t) && potencia >= POTENCIA_S) return null;
  if (letra === 's' && potencia > 0 && potencia < POTENCIA_S) return null;
  return letra ? `cooper ${letra}` : 'cooper';
}

/** "MINI COUNTRYMAN COOPER D 1.6 112" -> "countryman cooper d". O Mini de 3 e 5 portas não leva carroçaria. */
export function lerModeloMini(titulo: string, model: string | null, combustivel: string | null): string {
  const corpo = CARROCARIAS.find(c => c === limpar(model ?? ''));
  return [corpo, lerVersao(limpar(titulo), combustivel) ?? SEM_VERSAO].filter(Boolean).join(' ');
}

/** Nomes que o utilizador vê, pela ordem em que aparecem. */
const GRUPOS: [string, string][] = [
  ['', 'Mini normal (2/3 ou 5 portas)'], ['cabrio', 'Cabrio (descapotável)'], ['clubman', 'Clubman (carrinha)'], ['countryman', 'Countryman (SUV)'],
  ['coupe', 'Coupé (2 lugares)'], ['roadster', 'Roadster (descapotável de 2 lugares)'], ['paceman', 'Paceman (SUV de 3 portas)'], ['aceman', 'Aceman (elétrico)'],
];
const VERSOES: [string, string][] = [
  ['one', 'One (gasolina)'], ['one d', 'One D (diesel)'], ['cooper', 'Cooper (gasolina)'], ['cooper d', 'Cooper D (diesel)'], ['cooper s', 'Cooper S (gasolina)'], ['cooper sd', 'Cooper SD (diesel)'],
  ['cooper e', 'Cooper E (elétrico)'], ['cooper se', 'Cooper SE (elétrico ou híbrido)'], ['john cooper works', 'John Cooper Works (190 cv ou mais)'], [SEM_VERSAO, 'Não sei / não indicada no anúncio'],
];

/** "coupe cooper s" -> Coupé (2 lugares), Cooper S (gasolina). A ordem serve para arrumar as listas. */
export function descreverMini(modelo: string): { grupo: string; versao: string; ordem: number } {
  const corpo = CARROCARIAS.find(c => modelo.startsWith(`${c} `)) ?? '';
  const versao = corpo ? modelo.slice(corpo.length + 1) : modelo;
  const g = GRUPOS.findIndex(x => x[0] === corpo), v = VERSOES.findIndex(x => x[0] === versao);
  return { grupo: GRUPOS[g]![1], versao: VERSOES[v]?.[1] ?? versao, ordem: g * 100 + (v < 0 ? 99 : v) };
}
