import { funcoesCom, pode } from '../config/permissoes.ts';
import { acoesPara, COM_PERIODO, destinosDe, ESTADOS_DA_COLUNA, TRANSICOES } from '../config/processos.ts';
import { podePropor } from '../config/propostas.ts';
import { caminhoDe, carroDe, comCorrecao, contasDe, contasPedidas, medianaDe, operacaoDe, podeAceitar, precoDe, profissional, type ConsultaDeCarro } from '../hooks/processo.hook.ts';
import { avaliarVenda } from '../hooks/venda.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { pessoasCom } from '../models/loja.model.ts';
import { gravarEvento, gravarProcesso, listarEventos, listarProcessos, obterProcesso, quemPediuAlteracoes, trancarConsulta, type LinhaProcesso, type NovoEstado } from '../models/processo.model.ts';
import { trancarQuadro } from '../models/quadro.model.ts';
import { FALHA_OBJETIVO, objetivoCerto } from '../schemas/simulacao.schema.ts';
import type { ContasLojista } from '../types/consulta.types.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Avisar } from '../types/notificacao.types.ts';
import { COLUNAS } from '../types/processo.types.ts';
import type { Cartao, Coluna, ContasRefeitas, CorrecaoContas, Decisao, DetalheProcesso, EventoProcesso, PedidoAcao, Ponto, Preco, PrecosVistos, PrecoVisto } from '../types/processo.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import type { Veredicto } from '../types/simulacao.types.ts';
import { seguirQuadro } from './atendimento.service.ts';
import { comAvisos } from './notificacao.service.ts';
import { colunasDa, estadoNa, type ColunaLida } from './quadro.service.ts';
import { avaliarCompra, lucroDoNegocio, simular } from './simulacao.service.ts';

const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
const noCampo = (campo: string, mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo, mensagem }]);
const decide = (conta: Conta) => pode(conta.tipo, 'processos:decidir');

type Colunas = { id: string; origem: Coluna | null }[];
/** Só as que a loja usa. */
const colunasAtivas = async (db: Db, conta: Conta): Promise<Colunas> => (await colunasDa(db, conta.loja!.id)).filter(c => c.ativa).map(c => ({ id: c.id, origem: c.chave }));
function cartao(conta: Conta, { consulta, autor, processo, pedido }: LinhaProcesso, colunas: Colunas): Cartao {
  const quem = { autor: autor.id === conta.id, gerente: decide(conta), completo: podeAceitar(processo.pedido) }, destinos = destinosDe(processo, quem, colunas);
  return { consulta, autor, pedido, processo: { ...processo, acoes: [...acoesPara(processo.estado, quem, colunas.map(c => c.id)), ...(destinos.length ? ['mover' as const] : [])], destinos } };
}

/** Uma coluna do quadro. Quem não decide só vê as suas, peça o que pedir. */
export async function coluna(db: Db, conta: Conta, f: { coluna: string; pessoa?: string; dias: number; quantos: number }): Promise<{ cartoes: Cartao[]; meta: { total: number } }> {
  const origem = COLUNAS.find(c => c === f.coluna), [{ linhas, total }, colunas] = await Promise.all([
    listarProcessos(db, conta.loja!.id, { estados: origem ? ESTADOS_DA_COLUNA[origem] : ['propria'], coluna: origem ? null : f.coluna, pessoa: decide(conta) ? f.pessoa ?? null : conta.id, dias: origem && COM_PERIODO.includes(origem) ? f.dias : null, quantos: f.quantos }),
    colunasAtivas(db, conta),
  ]);
  return { cartoes: linhas.map(l => cartao(conta, l, colunas)), meta: { total } };
}

/** A quem não a pode ver responde-se como se não existisse. */
async function ler(db: Db, conta: Conta, id: string): Promise<LinhaProcesso & { consulta: ConsultaDeCarro }> {
  const l = await obterProcesso(db, conta.loja!.id, id);
  if (!l || (l.autor.id !== conta.id && !decide(conta))) throw falta();
  return l as LinhaProcesso & { consulta: ConsultaDeCarro };
}
export async function detalhe(db: Db, conta: Conta, id: string): Promise<DetalheProcesso> {
  const l = await ler(db, conta, id);
  const colunas = await colunasAtivas(db, conta), proposta = quantoPropor(conta, l, colunas);
  return { ...cartao(conta, l, colunas), proposta, propria: l.autor.id === conta.id, valorInicial: l.valorInicial, contas: contasDe(l.consulta), profissional: profissional(l.consulta), eventos: await listarEventos(db, id) };
}

/** A quem pediu para comprar, a loja vende, mesmo que as contas sejam as de o ir comprar a outro. */
const ladoDaProposta = ({ consulta: c, pedido }: { consulta: ConsultaDeCarro; pedido: string | null }) => (pedido ? c.entrada.operacao : operacaoDe(c));
/** Só para o que é pior para a loja: acima do máximo ao comprar, abaixo do mínimo ao vender. */
const quantoPropor = (conta: Conta, { autor, consulta: c, processo: p, pedido }: LinhaProcesso & { consulta: ConsultaDeCarro }, colunas: Colunas): DetalheProcesso['proposta'] => {
  const operacao = ladoDaProposta({ consulta: c, pedido }), outrasContas = operacao !== operacaoDe(c), limites = p.aprovada && !outrasContas;
  return { operacao, outrasContas, pode: podePropor(p, { autor: autor.id === conta.id, gerente: decide(conta) }, colunas.map(x => x.id)),
    maximo: limites && operacao === 'comprar' ? c.valor : null, minimo: limites && operacao === 'vender' ? p.minimo : null, aprovado: limites && c.valor !== null ? { de: p.minimo, ate: c.valor } : null,
  };
};
/** A consulta, se quem pede a puder ver, e se dela pode sair uma proposta. */
export async function paraPropor(db: Db, conta: Conta, id: string) {
  const linha = await ler(db, conta, id);
  return { linha, ...quantoPropor(conta, linha, await colunasAtivas(db, conta)) };
}
/** Enviar uma proposta também muda a consulta de coluna, se a loja usar a das propostas e ela ainda lá não estiver. */
export async function passarAProposta(t: Db, avisar: Avisar, conta: Conta, l: LinhaProcesso & { consulta: ConsultaDeCarro }) {
  if (!cartao(conta, l, await colunasAtivas(t, conta)).processo.acoes.includes('propor')) return;
  const pedido = { acao: 'propor', versao: l.processo.versao } as const, { novo, dados } = aplicar(l, pedido);
  await gravarProcesso(t, conta.loja!.id, l.consulta.id, novo);
  // O particular só sabe da proposta quando ela segue: ver criarProposta.
  await gravarEvento(t, l.consulta.id, { conta: conta.id, acao: 'propor', mensagem: null, dados });
  await avisarDaLoja(t, avisar, conta, l, pedido, novo, await colunasDa(t, conta.loja!.id));
}

function corrigir(c: ConsultaDeCarro, correcao: CorrecaoContas) {
  if (!objetivoCerto({ ...correcao, perfil: profissional(c) ? 'lojista' : 'particular' })) throw noCampo('objetivo', FALHA_OBJETIVO);
  const r = comCorrecao(c, correcao);
  if (!r) throw noCampo('valor', 'Não há dados para refazer as contas desta consulta. Indique o preço.');
  return { contas: r.contas as ContasLojista, simulacao: simular(r.entrada) };
}
/** A resposta a um valor escrito pelo gerente, com as regras de sempre. */
function veredictoDe(c: ConsultaDeCarro, valor: number): Veredicto | null {
  const preco = precoDe(c), mediana = medianaDe(c);
  if (operacaoDe(c) === 'comprar') return preco === null ? null : avaliarCompra(preco, valor);
  return mediana ? avaliarVenda(valor, mediana) : null;
}
/** Para se ver o resultado antes de decidir. Não grava nada. */
export async function experimentar(db: Db, conta: Conta, id: string, correcao: CorrecaoContas): Promise<ContasRefeitas> {
  const { valor, rotulo, veredicto, lucro } = corrigir((await ler(db, conta, id)).consulta, correcao).simulacao;
  return { valor, rotulo, veredicto, lucro };
}
/** O que um preço dá à loja, com as contas de agora ou com as que se está a experimentar. Não grava nada. */
export async function verPreco(db: Db, conta: Conta, id: string, { preco, contas: novas, proposta }: { preco: Preco; contas: CorrecaoContas | null; proposta: boolean }): Promise<PrecosVistos> {
  const l = await ler(db, conta, id), { consulta: c } = l, r = novas && corrigir(c, novas), operacao = proposta ? ladoDaProposta(l) : operacaoDe(c), trocadas = operacao !== operacaoDe(c), comprar = operacao === 'comprar', mediana = medianaDe(c), contas = novas ?? (c.contas && contasDe(c)), limite = trocadas ? null : r ? r.simulacao.valor : c.valor;
  // Se ainda vai comprar o veículo que propõe vender, conta que paga o máximo das contas.
  const pago = trocadas && !comprar ? c.valor : precoDe(c), lucroA = (v: number) => (contas && profissional(c) ? lucroDoNegocio({ operacao, reparacao: contas.reparacao, iva: contas.iva, pago, mediana }, v) : null);
  const ver = (v: number, lucro = lucroA(v)): PrecoVisto => ({
    preco: v, lucro, margem: lucro === null ? null : Math.round(lucro / v * 1000) / 10,
    mercado: mediana ? { diferenca: Math.round(v - mediana), percentagem: Math.round((v - mediana) / mediana * 1000) / 10 } : null,
    veredicto: comprar ? limite === null ? null : avaliarCompra(v, limite) : mediana ? avaliarVenda(v, mediana) : null,
  });
  return { de: preco.de === null ? null : ver(preco.de), ate: ver(preco.ate) };
}

const IMPOSSIVEL = 'Com estes valores, nenhum preço permite atingir o objetivo.', euros = (v: number) => `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(v)} €`;
const CAMPOS = ['objetivo', 'objetivoEm', 'reparacao', 'iva'] as const, SEM_CONTAS = { objetivo: 0, objetivoEm: 'euros' as const, reparacao: 0, iva: false };
/** O que fica gravado depois da ação, e o que vai para o histórico. */
function aplicar(l: LinhaProcesso & { consulta: ConsultaDeCarro }, a: Exclude<PedidoAcao, { acao: 'mover' }>): { novo: NovoEstado; dados: EventoProcesso['dados'] } {
  const { consulta: c, processo: p, corrigidas, fixado } = l;
  // Aceitar é aprovar com o que o gerente deixou gravado: do site não vem nenhum valor.
  if (a.acao === 'aceitar') return aplicar(l, { acao: 'aprovar', versao: a.versao, mensagem: null, contas: contasPedidas(contasDe(c), p.pedido!), valor: p.pedido!.preco?.ate ?? null, minimo: p.pedido!.preco?.de ?? null });
  const novo: NovoEstado = { estado: TRANSICOES[a.acao].para, coluna: null, contas: corrigidas, valor: fixado ? c.valor : null, veredicto: fixado ? c.veredicto as Veredicto | null : null, aprovada: p.aprovada, precoFinal: null, motivo: null, posicao: p.posicao, minimo: p.minimo, pedido: null };
  if (a.acao === 'fechar') return { novo: { ...novo, precoFinal: a.precoFinal }, dados: { precoFinal: a.precoFinal } };
  if (a.acao === 'perder') return { novo: { ...novo, motivo: a.motivo }, dados: { motivo: a.motivo } };
  if (a.acao === 'propor') return { novo, dados: {} };
  // Uma aprovação deixa de valer quando se devolve ou se recusa.
  if (a.acao === 'recusar') return { novo: { ...novo, aprovada: false, minimo: null }, dados: {} };
  if (a.acao === 'devolver') {
    const agora = contasDe(c), pedidas = contasPedidas(agora, a.pedido);
    if (!agora && (a.pedido.lucro || a.pedido.reparacao !== undefined || a.pedido.iva !== undefined)) throw noCampo('pedido', 'Não há dados para refazer as contas desta consulta. Peça o preço.');
    // Confirma-se já aqui: quem aceitar não pode ficar com contas impossíveis.
    if (pedidas && corrigir(c, pedidas).simulacao.valor <= 0 && !a.pedido.preco) throw noCampo('objetivo', IMPOSSIVEL);
    return { novo: { ...novo, aprovada: false, minimo: null, pedido: a.pedido }, dados: { pedido: a.pedido, agora: { preco: p.posicao, contas: agora } } };
  }

  const aprovar = a.acao === 'aprovar', r = a.contas && corrigir(c, a.contas), escrito = a.acao === 'aprovar' ? a.valor : null, valor = escrito ?? r?.simulacao.valor ?? c.valor;
  if (r && escrito === null && r.simulacao.valor <= 0) throw noCampo('objetivo', IMPOSSIVEL);
  if (aprovar && (valor === null || valor <= 0)) throw noCampo('valor', 'Indique o preço.');
  const minimo = a.acao === 'aprovar' ? a.minimo : null, preco = a.acao === 'pedir' ? a.posicao : { de: minimo, ate: valor! };
  if (minimo !== null && minimo >= valor!) throw noCampo('minimo', `Indique um valor abaixo de ${euros(valor!)}.`);
  const antes = contasDe(c), depois = a.contas ?? antes, mudou = valor !== c.valor || (a.contas !== null && CAMPOS.some(k => (a.contas![k] ?? 'euros') !== antes?.[k]));
  // Sem nada corrigido nem aprovado, continua a valer o que a consulta deu.
  const fixar = (aprovar || r !== null) && { valor, veredicto: escrito !== null ? veredictoDe(c, escrito) : r ? r.simulacao.veredicto : c.veredicto as Veredicto | null };
  return {
    novo: { ...novo, aprovada: aprovar, contas: r ? r.contas : corrigidas, ...fixar, minimo, ...(a.acao === 'pedir' && { posicao: a.posicao }) },
    dados: { ...(preco && { preco }), ...(mudou && { antes: { ...(antes ?? SEM_CONTAS), valor: c.valor }, depois: { ...(depois ?? SEM_CONTAS), valor } }) },
  };
}

/** Só muda de sítio: as contas, o valor e a aprovação ficam como estavam. */
function moverPara({ consulta: c, processo: p, corrigidas, fixado }: LinhaProcesso, id: string, colunas: ColunaLida[]): { novo: NovoEstado; dados: EventoProcesso['dados'] } {
  const para = colunas.find(x => x.id === id)!, de = colunas.find(x => (x.chave ? ESTADOS_DA_COLUNA[x.chave].includes(p.estado) : x.uuid === p.coluna));
  const { valor, veredicto } = c as ConsultaDeCarro;
  return { novo: { ...estadoNa(para), contas: corrigidas, valor: fixado ? valor : null, veredicto: fixado ? veredicto as Veredicto | null : null, aprovada: p.aprovada, precoFinal: null, motivo: null, posicao: p.posicao, minimo: p.minimo, pedido: null }, dados: { ...(de && { de: de.nome }), para: para.nome } };
}

const RESPOSTAS: Partial<Record<PedidoAcao['acao'], Decisao>> = { aprovar: 'aprovada', devolver: 'alteracoes', recusar: 'recusada' };
/** O pedido vai para o dono e para os gerentes; por email, só para os gerentes, ou para o dono se não houver mais nenhum. A resposta vai para quem fez a consulta. O resto vai para quem a fez ou, se foi essa pessoa a mudá-la, para quem decide. Ninguém é avisado do que ele próprio fez. */
async function avisarDaLoja(t: Db, avisar: Avisar, conta: Conta, l: LinhaProcesso & { consulta: ConsultaDeCarro }, a: PedidoAcao, novo: NovoEstado, colunas: ColunaLida[]) {
  const comum = { loja: conta.loja!.id, sobre: conta.id, email: true }, { id, numero } = l.consulta;
  const dados = { consulta: id, numero, carro: carroDe(l.consulta), caminho: caminhoDe(l.consulta), mensagem: 'mensagem' in a ? a.mensagem : null }, decisao = RESPOSTAS[a.acao];
  const quemDecide = async () => (await pessoasCom(t, comum.loja, funcoesCom('processos:decidir'))).filter(p => p.id !== conta.id);
  if (a.acao === 'pedir') {
    const outros = await quemDecide(), gerentes = outros.filter(p => p.tipo === 'gerente'), porEmail = gerentes.length ? gerentes : outros;
    for (const [email, pessoas] of [[true, porEmail], [false, outros.filter(p => !porEmail.includes(p))]] as const) if (pessoas.length) await avisar({ ...comum, email, tipo: 'avaliacao-pedida', dados, para: pessoas.map(p => p.id) });
  } else if (decisao && l.autor.id !== conta.id) await avisar({ ...comum, tipo: 'avaliacao-decidida', dados: { ...dados, decisao, ...(a.acao === 'devolver' && { pontos: Object.keys(a.pedido) as Ponto[] }) }, para: [l.autor.id] });
  else if (a.acao === 'aceitar') {
    const quem = await quemPediuAlteracoes(t, comum.loja, id);
    if (quem && quem !== conta.id) await avisar({ ...comum, email: false, tipo: 'alteracoes-aceites', dados, para: [quem] });
  } else if (!decisao) {
    const pessoas = l.autor.id === conta.id ? await quemDecide() : (await pessoasCom(t, comum.loja, funcoesCom('processos:usar'))).filter(p => p.id === l.autor.id);
    const passo = colunas.find(c => (c.chave ? ESTADOS_DA_COLUNA[c.chave].includes(novo.estado) : c.uuid === novo.coluna))?.nome ?? null;
    if (pessoas.length) await avisar({ ...comum, email: false, tipo: 'processo-mudou', dados: { ...dados, estado: novo.estado, passo }, para: pessoas.map(p => p.id) });
  }
}

/** Quem tem o quadro aberto vê logo a diferença. */
export async function avisarQuadro(ctx: ContextoContas, conta: Conta, id: string, autor = conta.id) {
  const pessoas = await pessoasCom(ctx.db, conta.loja!.id, funcoesCom('processos:decidir'));
  ctx.avisos.enviar([...new Set([autor, ...pessoas.map(p => p.id)])], { tipo: 'processo', consulta: id });
}

/** Muda o estado. Duas pessoas ao mesmo tempo: a segunda é avisada, e nada do que a primeira fez se perde. */
export async function agir(ctx: ContextoContas, conta: Conta, id: string, a: PedidoAcao): Promise<DetalheProcesso> {
  const loja = conta.loja!.id, comEmail = a.acao === 'pedir' || a.acao in RESPOSTAS;
  const autor = await comAvisos(ctx, { email: comEmail }, async (t, avisar) => {
    // As colunas não mudam a meio: ver editarQuadro.
    await trancarQuadro(t, loja, 'usar'); await trancarConsulta(t, id);
    const l = await ler(t, conta, id);
    if (l.processo.versao !== a.versao) throw new ErroApi(409, 'PROCESSO_MUDOU', 'Esta consulta mudou entretanto. Veja como está agora antes de continuar.');
    const colunas = await colunasDa(t, loja), pode = cartao(conta, l, colunas.filter(c => c.ativa).map(c => ({ id: c.id, origem: c.chave }))).processo;
    if (a.acao === 'mover' ? !pode.destinos.includes(a.coluna) : !pode.acoes.includes(a.acao)) throw new ErroApi(403, 'SEM_PERMISSAO', 'Não pode fazer isto no estado em que a consulta está.');
    const { novo, dados } = a.acao === 'mover' ? moverPara(l, a.coluna, colunas) : aplicar(l, a);
    await gravarProcesso(t, loja, id, novo);
    await gravarEvento(t, id, { conta: conta.id, acao: a.acao, mensagem: 'mensagem' in a ? a.mensagem : null, dados });
    await avisarDaLoja(t, avisar, conta, l, a, novo, colunas);
    await seguirQuadro(t, avisar, id, novo.estado);
    return l.autor.id;
  });
  await avisarQuadro(ctx, conta, id, autor);
  return detalhe(ctx.db, conta, id);
}
