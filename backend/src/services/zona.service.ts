import { emTransacao } from '../config/bd.ts';
import { hoje, somarDias } from '../config/datas.ts';
import { funcoesCom } from '../config/permissoes.ts';
import { DISTRITOS } from '../config/distritos.ts';
import { ANUNCIOS_DO_AVISO, AVISOS_POR_CONTA, CONTINENTE, DIAS_DO_AVISO, DIAS_DO_HISTORICO, ILHAS, LINHAS_DO_RESUMO, PORTUGAL } from '../config/zona.ts';
import { lembrar } from '../hooks/cache.hook.ts';
import { tratarVeiculo } from '../hooks/mercado.hook.ts';
import { carroDe } from '../hooks/processo.hook.ts';
import { montarListas } from '../hooks/zona.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { anunciosNovos, seguirPorDia } from '../models/mercado.model.ts';
import { zonaDaConta } from '../models/solicitacao.model.ts';
import { avisosPorMedir, avisosPorVer, distritoDaLoja, gravarAviso, gravarEvolucao, lerEvolucao, lerHistorico, linhasDaZona, linhasFiltradas, listarAvisos, lojasPorResumir, marcarAvisado, marcarResumidas, obterAviso, removerAviso, type AvisoPorVer } from '../models/zona.model.ts';
import type { Db } from '../types/db.types.ts';
import type { Dono } from '../types/garagem.types.ts';
import type { AvisoAberto, AvisoMercado, CriteriosAviso, FiltroZona, GrupoZonas, Janela, MercadoZona } from '../types/zona.types.ts';
import { confirmar, type ContextoEmails } from './confirmacao.service.ts';
import { resumoDaGaragem } from './garagem.service.ts';
import { comAvisos, type ContextoAvisos } from './notificacao.service.ts';

/** De quem é o pedido: a pessoa e a loja da sessão, se a tiver. */
export interface Quem { conta: string; loja: string | null }
/** Numa loja, a zona é a do stand. Um particular vê a da sua morada. */
const distritoDe = (db: Db, q: Quem | Dono) => (q.loja === null ? zonaDaConta(db, q.conta!) : distritoDaLoja(db, q.loja));

const nomeDaZona = (pedida: string, distrito: string) => (pedida === 'distrito' ? distrito : pedida === 'continente' ? CONTINENTE : pedida);
const gruposDe = (distrito: string): GrupoZonas[] => [
  { grupo: 'sua', zonas: [distrito] }, { grupo: 'conjuntos', zonas: [PORTUGAL, CONTINENTE] },
  { grupo: 'ilhas', zonas: ILHAS.filter(z => z !== distrito) }, { grupo: 'distritos', zonas: DISTRITOS.filter(z => z !== distrito) },
];

export async function mercadoDaZona(db: Db, quem: Quem | Dono, { zona: pedida, dias, filtro = {} }: { zona: string; dias: Janela; filtro?: FiltroZona }): Promise<MercadoZona> {
  const distrito = await distritoDe(db, quem), zona = nomeDaZona(pedida, distrito), chaves = Object.keys(filtro).sort() as (keyof FiltroZona)[];
  const contar = () => (chaves.length ? lembrar(db, 'zona', [zona, dias, chaves.map(c => [c, filtro[c]])], () => linhasFiltradas(db, zona, dias, filtro)) : linhasDaZona(db, zona, dias));
  const [linhas, h] = await Promise.all([contar(), lerHistorico(db)]);
  return { zona, zonas: gruposDe(distrito), dias, atualizado: h.fim, listas: montarListas(linhas, h, dias) };
}

const filtroDe = ({ marca, modelo, anoMin, anoMax, kmMax, combustivel, caixa }: CriteriosAviso) => ({ marca, modelo, anoMin, anoMax, kmMax, combustivel, caixa });
const recentes = (db: Db, a: CriteriosAviso) => anunciosNovos(db, filtroDe(a), { zona: a.zona, precoMax: a.precoMax, desde: somarDias(hoje(), -DIAS_DO_AVISO), limite: ANUNCIOS_DO_AVISO });
const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este aviso já não existe.');

export async function avisosDe(db: Db, conta: string): Promise<AvisoMercado[]> {
  return Promise.all((await listarAvisos(db, conta)).map(async a => ({ ...a, novos: (await recentes(db, a))[0]?.total ?? 0 })));
}
export async function abrirAviso(db: Db, conta: string, id: string): Promise<AvisoAberto> {
  const a = await obterAviso(db, conta, id);
  if (!a) throw falta();
  const [linhas, evolucao] = await Promise.all([recentes(db, a), lerEvolucao(db, id, somarDias(hoje(), -DIAS_DO_HISTORICO))]);
  return { ...a, novos: linhas[0]?.total ?? 0, anuncios: linhas.map(l => tratarVeiculo(l, [])), evolucao };
}
/** Guarda os dias que faltam na evolução de um aviso. O primeiro cálculo vai buscar os dias que já se recolheram. */
async function medir(db: Db, a: CriteriosAviso & { id: string }, medidoEm: string | null = null) {
  const dias = await seguirPorDia(db, filtroDe(a), { zona: a.zona, dias: DIAS_DO_HISTORICO, desde: medidoEm });
  if (dias.length) await gravarEvolucao(db, a.id, dias);
}
export async function criarAviso(ctx: ContextoEmails, { conta, loja }: Quem, c: CriteriosAviso): Promise<AvisoMercado[]> {
  const { db } = ctx, zona = nomeDaZona(c.zona, await distritoDe(db, { conta, loja })), id = await emTransacao(db, t => gravarAviso(t, conta, { ...c, zona }, AVISOS_POR_CONTA));
  if (!id) throw new ErroApi(409, 'LIMITE_ATINGIDO', `Já tem ${AVISOS_POR_CONTA} avisos. Elimine um para criar outro.`);
  // O aviso já está criado: se a evolução falhar, faz-se no dia seguinte.
  try { await medir(db, { ...c, id, zona }); } catch (e: any) { console.error('Falha ao medir um aviso do mercado:', e?.code ?? e?.message); }
  await confirmar(ctx, { tipo: 'aviso-criado', id });
  return avisosDe(db, conta);
}
export async function eliminarAviso(db: Db, conta: string, id: string): Promise<AvisoMercado[]> {
  if (!await removerAviso(db, conta, id)) throw falta();
  return avisosDe(db, conta);
}

async function verAviso(ctx: ContextoAvisos, a: AvisoPorVer, dia: string) {
  const novos = await anunciosNovos(ctx.db, filtroDe(a), { zona: a.zona, precoMax: a.precoMax, depoisDe: a.ultimo, limite: 1000 });
  if (!novos.length) return;
  const precos = novos.map(n => n.preco);
  await comAvisos(ctx, { email: false }, async (t, avisar) => {
    if (!await marcarAvisado(t, a.id, Math.max(...novos.map(n => Number(n.id))), dia)) return;
    await avisar({ tipo: 'mercado-aviso', para: [a.conta], ...(a.loja && { loja: a.loja }), dados: { aviso: a.id, carro: carroDe({ entrada: { marca: a.marca, modelo: a.modelo, ano: null } }), zona: a.zona, total: novos[0]!.total, precoDe: Math.min(...precos), precoAte: Math.max(...precos) } });
  });
}
/** Depois da recolha: guarda o dia na evolução de cada aviso e avisa dos que têm anúncios novos, no máximo uma vez por dia. */
export async function tratarAvisos(ctx: ContextoAvisos, dia = hoje()) {
  for (const { medidoEm, ...a } of await avisosPorMedir(ctx.db, funcoesCom('mercado:ver'))) {
    try { await medir(ctx.db, a, medidoEm); } catch (e: any) { console.error('Falha ao medir um aviso do mercado:', e?.code ?? e?.message); }
  }
  for (const a of await avisosPorVer(ctx.db, funcoesCom('mercado:ver'), dia)) {
    try { await verAviso(ctx, a, dia); } catch (e: any) { console.error('Falha ao ver um aviso do mercado:', e?.code ?? e?.message); }
  }
}

async function resumirLoja(ctx: ContextoAvisos, loja: string, dia: string) {
  const [garagem, { zona, listas }] = await Promise.all([resumoDaGaragem(ctx.db, loja, LINHAS_DO_RESUMO), mercadoDaZona(ctx.db, { conta: null, loja }, { zona: 'distrito', dias: 30 })]);
  const depressa = listas.find(l => l.lista === 'depressa')!.linhas.slice(0, LINHAS_DO_RESUMO).map(l => ({ carro: carroDe({ entrada: { marca: l.marca, modelo: l.modelo, ano: null } }), dias: l.diasSair!, saidas: l.saidas }));
  // Sem nada para dizer, não se escreve a ninguém.
  if (!garagem.parados.total && !garagem.acima.total && !depressa.length) return;
  await comAvisos(ctx, { email: true }, async (t, avisar) => {
    const para = await marcarResumidas(t, loja, funcoesCom('resumo:receber'), dia);
    if (para.length) await avisar({ tipo: 'resumo-semanal', para, loja, email: true, dados: { zona, ...garagem, depressa } });
  });
}
export async function tratarResumos(ctx: ContextoAvisos, dia = hoje()) {
  for (const loja of await lojasPorResumir(ctx.db, funcoesCom('resumo:receber'), dia)) {
    try { await resumirLoja(ctx, loja, dia); } catch (e: any) { console.error('Falha ao resumir a semana de uma loja:', e?.code ?? e?.message); }
  }
}
