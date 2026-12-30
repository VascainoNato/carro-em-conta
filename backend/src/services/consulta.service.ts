import { hoje } from '../config/datas.ts';
import { funcoesCom } from '../config/permissoes.ts';
import { DESCONTO_PADRAO } from '../config/regras.ts';
import { quemAbre, semContas } from '../hooks/consulta.hook.ts';
import { metaDaPagina } from '../hooks/pagina.hook.ts';
import { palavrasDe } from '../hooks/pesquisa.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { conversasCom, participantesDe, retirarConsulta } from '../models/chat.model.ts';
import { cancelarConsulta, estadoDaPropria, guardarConsulta, idDoNumero, contarConsultas, listarCanceladas, listarConsultas, listarPartilhadas, lojaQueVe, marcarPartilhada, mudarInteresse, numeroRepetido, obterCancelada, obterConsulta, procurarConsultas, ultimosCarros, reativarConsulta, renomearConsulta } from '../models/consulta.model.ts';
import { listarPartilhasDe } from '../models/partilha.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { AcessosConsulta, Consulta, ConsultaCancelada, ConsultaVista, FiltroAvancado, FiltroLista, Interesse, NovaConsulta, PedidoConsulta, ResultadoConsulta, ResumoConsultas, VistoConsulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { FiltroMercado } from '../types/mercado.types.ts';
import type { Fatia, MetaPagina } from '../types/pagina.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { exigirSemCliente, guardarSimulacao } from './atendimento.service.ts';
import { avaliarAnuncio } from './anuncioColado.service.ts';
import { avaliar } from './avaliacao.service.ts';
import { comparar, evolucao, mercado, veiculos } from './mercado.service.ts';
import { comAvisos } from './notificacao.service.ts';
import { simular } from './simulacao.service.ts';
import { exigirSemPedido } from './solicitacao.service.ts';

/** O mesmo que GET /mercado/veiculos dá sem se pedir outro número. */
const CARROS_POR_PAGINA = 10;

/** O mercado do modelo nesse ano, que a calculadora mostra por baixo das contas. */
async function verMercado(db: Db, { marca, modelo, ano, anoMin, anoMax, kmMin, kmMax, combustivel }: FiltroMercado) {
  const f = { marca, modelo, ano, anoMin, anoMax, kmMin, kmMax, combustivel };
  const [m, e, v] = await Promise.all([mercado(db, f), evolucao(db, f), veiculos(db, f, 1, CARROS_POR_PAGINA)]);
  return { ...m, evolucao: e, veiculos: v };
}

/** Faz as contas outra vez no servidor: o histórico nunca guarda um preço enviado pelo navegador. */
async function calcular(db: Db, p: PedidoConsulta): Promise<{ resultado: ResultadoConsulta; visto: VistoConsulta }> {
  if (p.tipo === 'comparacao') {
    const modelos = await comparar(db, p.modelos);
    return { resultado: { resultados: modelos.map(({ resumo: { anuncios, mediana } }) => ({ anuncios, mediana })) }, visto: { modelos } };
  }
  const { entrada, contas } = p;
  const [avaliacao, doMercado] = await Promise.all([p.tipo === 'anuncio' ? avaliarAnuncio(db, entrada, p.link) : avaliar(db, entrada), p.tipo === 'calculadora' ? verMercado(db, entrada) : null]);
  const { precos } = avaliacao, resposta = avaliacao.analise ?? avaliacao.intervalo, preco = precos?.mercado ?? null;
  // Na calculadora, a pessoa pode pôr outro valor no lugar do preço do mercado.
  const mediana = (p.tipo === 'calculadora' && p.contas?.mediana) || preco;
  const simulacao = contas && mediana ? simular({ perfil: 'lojista', desconto: DESCONTO_PADRAO, ...contas, mediana }) : null;
  return {
    resultado: simulacao
      ? { mercado: preco, valor: simulacao.valor, veredicto: simulacao.veredicto }
      : { mercado: preco, valor: null, veredicto: resposta && { codigo: resposta.codigo, mensagem: resposta.mensagem } },
    visto: { avaliacao, simulacao, ...(doMercado && { mercado: doMercado }) },
  };
}

const TENTATIVAS = 3;
/** A consulta e o pedido do PDF gravam-se juntos: ou ficam os dois, ou nenhum. */
export async function guardar(ctx: Pick<ContextoContas, 'db' | 'fila' | 'avisos'>, conta: Conta, { interesse = null, solicitacao = null, ...p }: NovaConsulta): Promise<Consulta> {
  const { db, fila } = ctx, { id, loja, tipo } = conta;
  const [{ resultado, visto }, pedirPdf] = await Promise.all([calcular(db, p), fila.abrir()]);
  for (let vez = 1; ; vez++) {
    try {
      return await comAvisos(ctx, { email: false }, async t => {
        const c = await guardarConsulta(t, { contaId: id, lojaId: loja?.id ?? null }, p, resultado, visto, hoje(), { interesse: tipo === 'particular' ? interesse : null, solicitacao });
        if (solicitacao) await guardarSimulacao(t, conta, solicitacao, c);
        await pedirPdf(t, c);
        return c;
      });
    } catch (e) { if (vez >= TENTATIVAS || !numeroRepetido(e)) throw e; } // Tenta-se com outro número.
  }
}
const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
function ouFalta<T>(c: T | null | undefined): T {
  if (!c) throw falta();
  return c;
}
/** A quem não a pode ver responde-se como se não existisse. Quem a podia abrir sabe que está cancelada, mas só quem a fez a pode reativar. */
export async function abrir(db: Db, conta: Conta, id: string): Promise<{ consulta: ConsultaVista; propria: boolean }> {
  const quem = quemAbre(conta), c = await obterConsulta(db, quem, id), cancelada = c ? null : await obterCancelada(db, quem, id);
  if (cancelada) throw new ErroApi(409, cancelada.propria ? 'CONSULTA_CANCELADA' : 'CONSULTA_INDISPONIVEL', 'Esta consulta está cancelada.');
  const { consulta, comContas, propria } = ouFalta(c);
  return { consulta: comContas ? consulta : semContas(consulta), propria };
}
/** Com as mesmas regras de acesso que abrir pelo id. */
export async function procurarNumero(db: Db, conta: Conta, numero: string): Promise<Consulta> {
  const c: Consulta & { visto?: unknown } = { ...(await abrir(db, conta, ouFalta(await idDoNumero(db, numero)))).consulta };
  delete c.visto;
  return c;
}
export async function partilhar(db: Db, contaId: string, id: string): Promise<Consulta> {
  return ouFalta(await marcarPartilhada(db, contaId, id));
}
/** Uma página da lista. Os filtros só servem para as ativas. */
export async function listar(db: Db, contaId: string, { estado, pagina, porPagina, ...filtro }: FiltroLista & Fatia & { estado: 'ativas' | 'canceladas' }): Promise<{ consultas: (Consulta | ConsultaCancelada)[]; meta: MetaPagina & Record<string, unknown> }> {
  const f = { pagina, porPagina }, { consultas, total } = await (estado === 'canceladas' ? listarCanceladas(db, contaId, f) : listarConsultas(db, contaId, filtro, f));
  return { consultas, meta: metaDaPagina(total, f) };
}

/** Chegam para sugerir os últimos carros, mesmo com alguns repetidos. */
const ULTIMAS = 20;
/** Com filtros, as contagens são só das que os cumprem. As canceladas e os últimos carros são sempre os mesmos. */
export async function resumo(db: Db, contaId: string, filtro: FiltroAvancado = {}): Promise<ResumoConsultas> {
  const [{ tipos, canceladas }, carros] = await Promise.all([contarConsultas(db, contaId, filtro), ultimosCarros(db, contaId, ULTIMAS)]);
  return { total: tipos.reduce((n, t) => n + t.total, 0), canceladas, tipos, carros: [...new Map(carros.map(c => [`${c.marca}|${c.modelo}|${c.ano}`, c])).values()] };
}

const RESULTADOS = 20, SEM_TEXTO = 5, PALAVRAS = 12;
/** Procura nas próprias. Sem texto, dá as últimas. */
export async function procurar(db: Db, contaId: string, texto: string): Promise<{ consultas: Consulta[]; meta: { total: number } }> {
  const palavras = palavrasDe(texto).slice(0, PALAVRAS);
  // Só sinais, como "???", não é o mesmo que não escrever nada.
  if (!palavras.length && texto) return { consultas: [], meta: { total: 0 } };
  const { consultas, total } = await procurarConsultas(db, contaId, palavras, palavras.length ? RESULTADOS : SEM_TEXTO);
  return { consultas, meta: { total } };
}

/** Quem tem o chat aberto vê logo a diferença no cartão. */
async function avisarConversas({ db, avisos }: ContextoContas, consulta: string) {
  for (const { conversa, participantes } of await conversasCom(db, consulta)) avisos.enviar(participantes, { tipo: 'consulta', conversa });
}
/** Sai da lista e deixa de abrir para toda a gente, mas fica guardada. */
export async function cancelar(ctx: ContextoContas, contaId: string, id: string): Promise<null> {
  await exigirSemPedido(ctx.db, contaId, id); await exigirSemCliente(ctx.db, id);
  if (await cancelarConsulta(ctx.db, contaId, id)) await avisarConversas(ctx, id);
  else if (!(await estadoDaPropria(ctx.db, contaId, id))) throw falta();
  return null;
}
export async function reativar(ctx: ContextoContas, contaId: string, id: string): Promise<Consulta> {
  const c = ouFalta(await reativarConsulta(ctx.db, contaId, id));
  await avisarConversas(ctx, id);
  return c;
}
export async function renomear(ctx: ContextoContas, contaId: string, id: string, nome: string | null): Promise<Consulta> {
  const c = ouFalta(await renomearConsulta(ctx.db, contaId, id, nome));
  await avisarConversas(ctx, id);
  return c;
}

/** Os profissionais não o indicam. */
export async function dizerInteresse(db: Db, conta: Conta, id: string, i: Interesse): Promise<Consulta> {
  if (conta.tipo !== 'particular') throw falta();
  if (i.intencao === 'valor') await exigirSemPedido(db, conta.id, id);
  return ouFalta(await mudarInteresse(db, conta.id, id, i));
}

async function exigirAtiva(db: Db, contaId: string, id: string) {
  if ((await estadoDaPropria(db, contaId, id)) !== 'ativa') throw falta();
}
export async function acessos(db: Db, contaId: string, id: string): Promise<AcessosConsulta> {
  await exigirAtiva(db, contaId, id);
  const [responsavel, conversas, links] = await Promise.all([lojaQueVe(db, id, funcoesCom('consultas:loja')), listarPartilhadas(db, contaId, id), listarPartilhasDe(db, id)]);
  return { responsavel, conversas, links };
}
/** Apaga as mensagens com a consulta nessa conversa, e os PDF delas. */
export async function retirarAcesso(ctx: ContextoContas, contaId: string, id: string, conversa: string): Promise<null> {
  await exigirAtiva(ctx.db, contaId, id);
  const retiradas = await retirarConsulta(ctx.db, contaId, id, conversa), pessoas = await participantesDe(ctx.db, conversa);
  for (const m of retiradas) {
    if (m.anexo && m.loja) await ctx.ficheiros.apagar(m.loja, m.anexo);
    ctx.avisos.enviar(pessoas, { tipo: 'apagada', conversa, id: m.id });
  }
  return null;
}
