// Do mais comprido para o mais curto, para "blue dci" ganhar a "dci".
const TIPOS = ['blue dci', 'bluehdi', 'puretech', 'multijet', 'ecoboost', 'ecoblue', 'e hybrid', 'hybrid', 'e hdi', 't gdi', 'tfsi', 'crdi', 'cdti', 'tdci', 'cdi', 'dci', 'gdi', 'hdi', 'jtd', 'mpi', 'tce', 'tdi', 'thp', 'tsi', 'vti'];
const MOTOR = new RegExp(String.raw`(?<![\d.])(\d\.\d)(?![\d.])(?: ?(${TIPOS.join('|')})(?![a-z]))?`);

/** Lê a motorização de um texto já limpo: "renault clio 1.5 dci zen" -> "1.5 dci". */
export function lerMotor(texto: string): string | null {
  const m = texto.match(MOTOR);
  return m ? [m[1], m[2]].filter(Boolean).join(' ') : null;
}
