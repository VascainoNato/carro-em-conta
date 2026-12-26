const lisboa = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' });

/** Data de hoje em Lisboa, como AAAA-MM-DD. */
export const hoje = () => lisboa.format(new Date());
const relogio = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Diz se em Lisboa já passou da hora indicada ("03:00"). */
export const jaPassou = (hora: string, agora = new Date()) => relogio.format(agora) >= hora.padStart(5, '0');
export const somarDias = (data: string, n: number) =>
  new Date(Date.parse(`${data}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
