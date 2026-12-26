import type { Response } from 'express';
import type { RespostaSucesso } from '../types/api.types.ts';

export function responder<T>(res: Response, dados: T, meta?: Record<string, unknown>) {
  const corpo: RespostaSucesso<T> = { sucesso: true, dados, ...(meta && { meta }) };
  res.json(corpo);
}
