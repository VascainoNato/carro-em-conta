import { lerDistrito } from '../config/distritos.ts';
import { limpar } from '../config/marcas.ts';
import type { Concelho } from '../types/conta.types.ts';
import type { MoradaExterna } from '../types/morada.types.ts';

/** "Lagoa (São Miguel)" -> Lagoa dos Açores; "Calheta (São Jorge)" -> Calheta de São Jorge. null quando há dúvida: nunca adivinha. */
export function encontrarConcelho(m: Pick<MoradaExterna, 'concelho' | 'distrito'>, concelhos: Concelho[]): Concelho | null {
  const nome = limpar(m.concelho.replace(/\(.*\)/, '')), zona = lerDistrito(m.distrito);
  const daZona = concelhos.filter(c => zona !== null && lerDistrito(c.distrito) === zona);
  const iguais = daZona.filter(c => limpar(c.nome) === nome);
  const parecidos = iguais.length ? iguais : daZona.filter(c => limpar(c.nome).startsWith(`${nome} `) && limpar(c.distrito) === limpar(m.distrito));
  return parecidos.length === 1 ? parecidos[0]! : null;
}

/** A fonte escreve às vezes "Montemor-O-Novo". Quando a localidade é a sede, usa-se o nome oficial do concelho. */
export const nomeLocalidade = (localidade: string, c: Concelho) => (limpar(localidade) === limpar(c.nome) ? c.nome : localidade.trim());
