/** Limites da conta da TheCarApi. Mudar no .env quando o plano mudar. */
export const limitesApi = (env: NodeJS.ProcessEnv = process.env) => ({ dia: Number(env.THECARAPI_POR_DIA) || 500, mes: Number(env.THECARAPI_POR_MES) || 3000 });

/** Pedidos que se podem gastar hoje sem deixar o resto do mês a zero. "gastos" são os já feitos. */
export function orcamentoDeHoje(data: string, gastos: { hoje: number; mes: number }, limites: { dia: number; mes: number }): number {
  const [ano, mes, dia] = data.split('-').map(Number) as [number, number, number];
  const diasQueFaltam = new Date(Date.UTC(ano, mes, 0)).getUTCDate() - dia + 1;
  const porDia = Math.floor((limites.mes - (gastos.mes - gastos.hoje)) / diasQueFaltam);
  return Math.max(0, Math.min(limites.dia, porDia) - gastos.hoje);
}

/** Primeiro as que nunca foram recolhidas, depois as mais antigas. Pára na primeira que não cabe, para nenhuma ficar sempre para trás. */
export function escolherRecolhas<T extends { custo: number; ultima: string | null }>(pesquisas: T[], orcamento: number): T[] {
  const escolhidas: T[] = [];
  for (const p of [...pesquisas].sort((a, b) => (a.ultima ?? '').localeCompare(b.ultima ?? ''))) {
    if (p.custo > orcamento) break;
    orcamento -= p.custo; escolhidas.push(p);
  }
  return escolhidas;
}
