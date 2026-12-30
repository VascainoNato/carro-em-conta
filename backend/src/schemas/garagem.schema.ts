import { z } from 'zod';
import { hoje } from '../config/datas.ts';
import { FREQUENCIAS, ORDENS } from '../types/garagem.types.ts';
import { intervalosCertos, semLimitesVazios, semMisturar, valorOuIntervalo } from './intervalo.schema.ts';
import { camposFiltro } from './mercado.schema.ts';
import { paginacao } from './pagina.schema.ts';
import { FALHA_OBJETIVO, objetivoCerto } from './simulacao.schema.ts';

const MUITO = 'O valor é demasiado alto.', euros = z.number('Indique um valor.').min(0, 'Indique um valor positivo.').max(5_000_000, MUITO), preco = euros.positive('Indique um valor acima de zero.');
const loja = z.object({
  entradaEm: z.iso.date('Indique uma data completa.').refine(d => d <= hoje(), 'Indique uma data até hoje.').refine(d => d >= '1990-01-01', 'Indique uma data mais recente.'),
  precoCompra: preco.nullable().default(null), despesas: euros.nullable().default(null),
  objetivo: euros.nullable().default(null), objetivoEm: z.enum(['euros', 'percentagem', 'percentagem-venda']).default('euros'),
  iva: z.boolean().default(true), custoDia: euros.max(10_000, MUITO).nullable().default(null), anunciado: preco.nullable().default(null),
}).refine(l => l.objetivo === null || objetivoCerto({ objetivo: l.objetivo, objetivoEm: l.objetivoEm }), { path: ['objetivo'], error: FALHA_OBJETIVO });

const ano = z.number('Indique o ano.').int().min(1950, 'Indique um ano a partir de 1950.').refine(a => a <= Number(hoje().slice(0, 4)) + 1, 'Este ano ainda não chegou.');
export const viaturaSchema = z.object({
  nome: z.string().trim().max(60, 'Use até 60 caracteres.').nullable().default(null).transform(n => n || null),
  marca: camposFiltro.marca, modelo: z.string('Escolha o modelo.').trim().min(1, 'Escolha o modelo.').max(60),
  ano: ano.nullable().default(null), anoMin: ano.nullish().transform(a => a ?? undefined), anoMax: ano.nullish().transform(a => a ?? undefined),
  km: z.number().int().min(0).max(2_000_000, MUITO).nullable().default(null),
  combustivel: camposFiltro.combustivel.transform(c => c ?? null), caixa: camposFiltro.caixa.transform(c => c ?? null),
  aviso: z.enum(FREQUENCIAS, 'Escolha de quanto em quanto tempo quer o aviso.').nullable().default(null),
  loja: loja.nullable().default(null),
}).superRefine(intervalosCertos(['ano'])).superRefine(semMisturar(['ano'])).superRefine(valorOuIntervalo({ ano: 'Indique o ano.' })).transform(semLimitesVazios);
export const viaturaIdSchema = z.object({ id: z.uuid('Este veículo já não está na garagem.') });
export const tendenciaSchema = z.object({ ligada: z.boolean('Diga se quer o aviso.') });
export const daConsultaSchema = z.object({ consulta: z.uuid('Consulta desconhecida.') });
export const garagemSchema = z.object({ ...paginacao(10), dias: z.coerce.number().pipe(z.literal([30, 60, 90], 'Escolha 30, 60 ou 90 dias.')).optional(), ordem: z.enum(ORDENS).default('recentes') });
export const ficheiroSchema = z.object({ nome: z.string().trim().min(1, 'O ficheiro não tem nome.').max(200, 'O nome do ficheiro é demasiado longo.') });
