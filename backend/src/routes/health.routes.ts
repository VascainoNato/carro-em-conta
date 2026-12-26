import { Router } from 'express';
import type { Ambiente } from '../config/ambiente.ts';
import { responder } from '../middlewares/resposta.ts';
import { verificarHealth } from '../services/health.service.ts';
import type { Db } from '../types/db.types.ts';

export const healthRoutes = (db: Db, ambiente: Ambiente) =>
  Router().get('/', async (_req, res) => responder(res, await verificarHealth(db, ambiente)));
