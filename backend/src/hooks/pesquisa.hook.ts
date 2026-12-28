import { ALCUNHAS, limpar } from '../config/marcas.ts';
import { lerMotor } from '../config/motores.ts';
import type { TextoLido } from '../types/pesquisa.types.ts';

const COMBUSTIVEIS: [RegExp, string][] = [
  [/\b(hibrid[oa]|hybrid)\b/, 'hibrido'], [/\beletric[oa]\b/, 'eletrico'], [/\b(diesel|gasoleo)\b/, 'diesel'], [/\bgpl\b/, 'gpl'], [/\bgasolina\b/, 'gasolina'],
];
const CAIXAS: [RegExp, string][] = [[/\bautomatic[oa]\b/, 'automatica'], [/\bmanual\b/, 'manual']];
const KM = /\b(?:(?:ate|menos de|max) )?(\d{1,3}(?:[ .]\d{3})+|\d+)( mil)? ?kms?\b/;
const ANO = /^(19[5-9]\d|20[0-3]\d)$/;

/** Separa "clio 2020 diesel" nas suas partes. Não consulta o banco. */
export function lerPesquisa(original: string): TextoLido {
  let t = limpar(original);
  const tirar = (lista: [RegExp, string][]) => {
    const achado = lista.find(([r]) => r.test(t));
    if (achado) t = t.replace(achado[0], ' ');
    return achado?.[1] ?? null;
  };
  const km = t.match(KM);
  if (km) t = t.replace(km[0], ' ');
  const versao = lerMotor(t);
  if (versao) t = t.replace(versao, ' ').replace(versao.split(' ')[0]!, ' ');
  const combustivel = tirar(COMBUSTIVEIS), caixa = tirar(CAIXAS);
  if (caixa) t = t.replace(/\bcaixa\b/, ' ');

  // "mercedes a180" é a Classe A, versão 180: sem isto, ganhava o "a 45 amg" por ter a letra solta.
  if (/\bmercedes\b/.test(t)) t = t.replace(/\b(?:classe )?([abces]) ?(\d{3}) ?(de|d|e)?\b/, (_, l, n, c) => `classe ${l} ${n}${c ? ` ${c}` : ''}`);

  const palavras = t.split(/\s+/).filter(Boolean).flatMap(p => (ALCUNHAS[p] ? limpar(ALCUNHAS[p]).split(' ') : [p]))
    // "mercedes benz" já vem completo: não repetir "benz".
    .filter((p, i, l) => p !== l[i - 1]);
  const leituras: TextoLido['leituras'] = [{ texto: palavras.join(' '), ano: null }];
  palavras.forEach((p, i) => { if (ANO.test(p)) leituras.push({ texto: palavras.filter((_, j) => j !== i).join(' '), ano: Number(p) }); });
  return {
    leituras: leituras.filter(l => l.texto),
    kmMax: km ? Number(km[1]!.replace(/\D/g, '')) * (km[2] ? 1000 : 1) : null,
    combustivel, caixa, versao,
  };
}

/** As palavras de um texto, sem acentos nem sinais. Têm de sair iguais às de so_palavras, no schema.sql. */
export const palavrasDe = (texto: string) => limpar(texto).split(/[^a-z0-9]+/).filter(Boolean);

/** Texto a guardar quando não há resultado. Tira o que possa ser um contacto. */
export const limparParaGuardar = (texto: string) =>
  limpar(texto.replace(/\S+@\S+/g, ' ').replace(/(?:\+?\d[\s.-]?){9,}/g, ' ')).slice(0, 80).trim();
