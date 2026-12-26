import type { EstadoFonte, FonteBruta } from '../types/health.types.ts';

export const tratarFontes = (linhas: FonteBruta[]): EstadoFonte[] =>
  linhas.map(l => ({ nome: l.nome, autorizada: l.autorizada, ultimaRecolha: l.ultima_recolha }));
