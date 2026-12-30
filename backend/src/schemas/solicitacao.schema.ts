import { z } from 'zod';
import { DISTANCIAS, ZONAS_DE_STANDS } from '../config/solicitacoes.ts';
import { PRAZOS } from '../types/consulta.types.ts';
import { ESTADOS_SOLICITACAO, GRUPOS_PEDIDOS, RESPOSTAS_ATENDIMENTO, RESPOSTAS_CLIENTE } from '../types/solicitacao.types.ts';
import { intervalosCertos } from './intervalo.schema.ts';
import { paginacao } from './pagina.schema.ts';

const zona = z.enum(ZONAS_DE_STANDS, 'Escolha um distrito da lista.');
/** Null é Portugal inteiro. */
const zonas = z.array(zona).min(1, 'Escolha pelo menos um distrito.').max(ZONAS_DE_STANDS.length).transform(z => [...new Set(z)]).nullable();

export const solicitacaoIdSchema = z.object({ id: z.uuid('Esta solicitação já não existe.') });
/** "confirmo" é a autorização da pessoa: sem ela, nada segue. */
export const novaSolicitacaoSchema = z.object({ consulta: z.uuid('Esta consulta já não existe.'), zonas, confirmo: z.literal(true, 'Confirme que quer enviar o pedido.') });
export const estadoSolicitacaoSchema = z.object({ estado: z.enum(ESTADOS_SOLICITACAO, 'Escolha uma das opções.') });
/** "atendimento" é o stand a que se responde. */
export const respostaClienteSchema = z.object({ atendimento: z.uuid('Este stand já não está a tratar do seu pedido.'), resposta: z.enum(RESPOSTAS_CLIENTE, 'Escolha uma das opções.'), /** Ao falar: a primeira mensagem para o stand. */ mensagem: z.string().trim().max(1000, 'Use até 1000 caracteres.').nullable().default(null).transform(t => t || null) });
export const quadroPedidosSchema = z.object({ operacao: z.enum(['comprar', 'vender']).optional(), dias: z.coerce.number().int().min(1).max(366).optional() });
export const opcoesSolicitacaoSchema = z.object({ consulta: z.uuid('Esta consulta já não existe.') });
/** Em texto, porque vai no endereço: "Porto,Braga". Sem nada, é Portugal inteiro. */
export const alcanceSchema = z.object({ zonas: z.string().max(400).optional().transform(t => (t ? t.split(',') : null)).pipe(zonas) });

const ano = z.coerce.number().int().min(1900, 'Indique um ano válido.').max(2100, 'Indique um ano válido.').optional(), km = z.coerce.number().int().min(0, 'Indique os quilómetros.').max(5_000_000, 'Indique os quilómetros.').optional(), dia = z.iso.date('Indique uma data válida.').optional();
const filtros = {
  // Vai no endereço: "enviada,tratar". De início, os novos e os que a loja está a tratar.
  estado: z.string().max(60).default('enviada,tratar').transform(t => [...new Set(t.split(','))]).pipe(z.array(z.enum(GRUPOS_PEDIDOS, 'Escolha uma situação da lista.')).min(1)), operacao: z.enum(['comprar', 'vender']).optional(), prazo: z.enum(PRAZOS).optional(), marca: z.string().trim().min(1).max(60).optional(),
  distancia: z.coerce.number().pipe(z.literal([...DISTANCIAS], 'Escolha uma distância da lista.')).optional(),
  dataMin: dia, dataMax: dia, anoMin: ano, anoMax: ano, kmMin: km, kmMax: km,
}, certos = intervalosCertos(['data', 'ano', 'km']);
/** O histórico de um particular. As datas são as do pedido. */
export const listaSolicitacoesSchema = z.object({ ...paginacao(10), estado: z.enum(ESTADOS_SOLICITACAO).optional(), operacao: z.enum(['comprar', 'vender']).optional(), dataMin: dia, dataMax: dia }).superRefine(intervalosCertos(['data']));
export const mapaPedidosSchema = z.object(filtros).superRefine(certos);
export const pedidosLojaSchema = z.object({ ...paginacao(10), ...filtros, zona: zona.optional(), concelho: z.string().regex(/^\d{4}$/, 'Este concelho não existe.').optional() }).superRefine(certos);
export const estadoAtendimentoSchema = z.object({ estado: z.enum(RESPOSTAS_ATENDIMENTO, 'Escolha uma das opções.') });
export const distritosLojaSchema = z.object({ zonas: zonas.unwrap() });
export const usarSimulacaoSchema = z.object({ consulta: z.uuid('Esta simulação já não existe.') });
export const responsavelSchema = z.object({ responsavel: z.uuid('Escolha quem vai tratar do pedido.') });
