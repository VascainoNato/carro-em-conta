/** qa: carros inventados e fontes simuladas. real: sites verdadeiros, com autorização assinada. */
export type Ambiente = 'real' | 'qa';

export function lerAmbiente(valor = process.env.AMBIENTE): Ambiente {
  if (!valor || valor === 'real') return 'real';
  if (valor === 'qa') return 'qa';
  throw new Error(`AMBIENTE inválido: ${valor}. Use "real" ou "qa".`);
}
