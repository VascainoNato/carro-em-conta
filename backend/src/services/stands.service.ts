import { margemKm } from '../config/regras.ts';
import { STANDS_ANOS, STANDS_POR_DIA } from '../config/stands.ts';
import { quemAbre } from '../hooks/consulta.hook.ts';
import { carroDe, operacaoDe, type ConsultaDeCarro } from '../hooks/processo.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { obterConsulta } from '../models/consulta.model.ts';
import { gravarPartilha, gravarPedido, lerPartilha, standsDaZona, trancarPedidos } from '../models/stands.model.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { CarroProcurado, PartilhaStands, StandCandidato, StandsDaZona } from '../types/stands.types.ts';
import { comAvisos } from './notificacao.service.ts';

type Ctx = Pick<ContextoContas, 'db' | 'fila' | 'avisos' | 'partilhaStands'>;
/** Só particulares, e só com a partilha aberta neste servidor (ver PARTILHA_STANDS em config/env.ts). */
const podePartilhar = (ctx: Pick<Ctx, 'partilhaStands'>, conta: Conta) => ctx.partilhaStands && conta.tipo === 'particular';

/** Sem um modelo certo não se sabe que stands interessam. */
function procurado({ entrada: e }: ConsultaDeCarro): CarroProcurado | null {
  if (e.modelo === null) return null;
  const min = e.anoMin ?? e.ano, max = e.anoMax ?? e.ano, km = typeof e.km === 'number' ? margemKm(e.km) : null;
  return {
    marca: e.marca, modelo: e.modelo, anoMin: min ? min - STANDS_ANOS : null, anoMax: max ? max + STANDS_ANOS : null,
    kmMin: km === null ? e.kmMin ?? null : Math.max(0, Math.round(e.km! - km)), kmMax: km === null ? e.kmMax ?? null : Math.round(e.km! + km),
  };
}
async function minha(db: Db, conta: Conta, id: string): Promise<ConsultaDeCarro | null> {
  const a = await obterConsulta(db, quemAbre(conta), id);
  if (!a?.propria) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
  return a.consulta.tipo === 'comparacao' ? null : a.consulta;
}

/** Null: a partilha não se aplica a esta conta. */
export const verPartilha = async (ctx: Ctx, conta: Conta): Promise<PartilhaStands | null> => (podePartilhar(ctx, conta) ? lerPartilha(ctx.db, conta.id) : null);
export async function mudarPartilha(ctx: Ctx, conta: Conta, p: PartilhaStands) {
  if (!podePartilhar(ctx, conta)) throw new ErroApi(403, 'SEM_PERMISSAO', 'Esta opção não está disponível para a sua conta.');
  await gravarPartilha(ctx.db, conta.id, p);
}

const semDados = ({ id, nome, concelho, distanciaKm, enviadoEm }: StandCandidato) => ({ id, nome, concelho, distanciaKm, enviadoEm });
/** Os stands a quem se pode enviar esta consulta. Sem nenhum, o site não mostra nada. */
export async function verStands(ctx: Ctx, conta: Conta, id: string): Promise<StandsDaZona> {
  const c = await minha(ctx.db, conta, id), carro = c && procurado(c);
  if (!podePartilhar(ctx, conta)) return { preferencia: 'nunca', stands: [] };
  const preferencia = await lerPartilha(ctx.db, conta.id);
  return { preferencia, stands: carro && preferencia !== 'nunca' ? (await standsDaZona(ctx.db, conta.id, carro)).map(semDados) : [] };
}

/** Só seguem o nome, o email, o carro, o concelho e se quer comprar ou vender. Nunca os preços nem as contas. */
async function enviar(ctx: Ctx, conta: Conta, c: ConsultaDeCarro, carro: CarroProcurado, { escolhidos, sozinho }: { /** Null: todos os que se podem. */ escolhidos: string[] | null; sozinho: boolean }) {
  await comAvisos(ctx, { email: true }, async (t, avisar) => {
    const hoje = await trancarPedidos(t, conta.id), novos = (await standsDaZona(t, conta.id, carro)).filter(s => !s.enviadoEm && (!escolhidos || escolhidos.includes(s.id)));
    if (hoje + novos.length > STANDS_POR_DIA) throw new ErroApi(409, 'LIMITE_ATINGIDO', 'Já partilhou muitas consultas hoje. Tente amanhã.');
    const km = typeof c.entrada.km === 'number' ? `, ${String(c.entrada.km).replace(/\B(?=(\d{3})+$)/g, '.')} km` : '';
    for (const s of novos) {
      await gravarPedido(t, { conta: conta.id, loja: s.id, consulta: c.id, marca: carro.marca, modelo: carro.modelo, sozinho });
      await avisar({ tipo: 'pedido-cliente', dados: { carro: carroDe(c) + km, operacao: operacaoDe(c), concelho: conta.morada.concelho.nome, contacto: conta.email, semelhante: s.semelhante }, para: [s.dono], loja: s.id, sobre: conta.id, email: true });
    }
  });
}
export async function partilharComStands(ctx: Ctx, conta: Conta, id: string, escolhidos: string[]): Promise<StandsDaZona> {
  const c = await minha(ctx.db, conta, id), carro = c && procurado(c);
  if (!podePartilhar(ctx, conta) || await lerPartilha(ctx.db, conta.id) === 'nunca') throw new ErroApi(403, 'SEM_PERMISSAO', 'A partilha com stands está desligada nas suas preferências.');
  if (!carro) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Só se partilha com stands uma consulta com um modelo.');
  await enviar(ctx, conta, c, carro, { escolhidos, sozinho: false });
  return verStands(ctx, conta, id);
}
/** Para quem escolheu "sempre". Comparações e calculadora nunca seguem sozinhas. Se falhar, a consulta fica guardada na mesma. */
export async function partilharSozinha(ctx: Ctx, conta: Conta, c: Consulta) {
  if (c.tipo !== 'avaliacao' || !podePartilhar(ctx, conta)) return;
  try {
    const carro = procurado(c);
    if (carro && await lerPartilha(ctx.db, conta.id) === 'sempre') await enviar(ctx, conta, c, carro, { escolhidos: null, sozinho: true });
  } catch (e: any) { if (!(e instanceof ErroApi)) console.error('Falha ao partilhar com stands:', e?.code ?? 'desconhecida'); }
}
