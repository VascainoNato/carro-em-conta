import { limpar } from './marcas.ts';

/** Os do Continente, por ordem alfabética. */
export const DISTRITOS = ['Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro', 'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Porto', 'Santarém', 'Setúbal', 'Viana do Castelo', 'Vila Real', 'Viseu'];
const MADEIRA = ['madeira', 'porto santo', 'funchal'];
const ACORES = ['acores', 'azores', 'sao miguel', 'santa maria', 'terceira', 'graciosa', 'sao jorge', 'pico', 'faial', 'flores', 'corvo', 'ponta delgada', 'angra do heroismo', 'horta'];

const NOMES = new Map([...DISTRITOS.map(d => [limpar(d), d] as const), ...MADEIRA.map(d => [d, 'Madeira'] as const), ...ACORES.map(d => [d, 'Açores'] as const)]);

/** "SETUBAL" -> "Setúbal", "Ilha do Pico" -> "Açores". null quando não reconhece: nunca adivinha. */
export const lerDistrito = (texto?: string | null): string | null =>
  NOMES.get(limpar(texto ?? '').replace(/^(distrito|ilha|regiao autonoma)( d[aeo]s?)? /, '')) ?? null;
