import { emTransacao } from '../config/bd.ts';
import { hoje, somarDias } from '../config/datas.ts';
import { CARROS_NO_AVISO, CARROS_POR_CONTA, CARROS_POR_LOJA, DIAS_ENTRE_VALORES, MARCOS, VALORES_NO_GRAFICO } from '../config/garagem.ts';
import { funcoesCom, pode } from '../config/permissoes.ts';
import { DESCONTO_PADRAO } from '../config/regras.ts';
import { quemAbre } from '../hooks/consulta.hook.ts';
import { metaDaPagina, saltar } from '../hooks/pagina.hook.ts';
import { nomeNaGaragem } from '../hooks/garagem.hook.ts';
import { operacaoDe, precoDe } from '../hooks/processo.hook.ts';
import type { CarroDoFicheiro } from '../hooks/stock.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { obterConsulta } from '../models/consulta.model.ts';
import { pessoasCom } from '../models/loja.model.ts';
import { obterProcesso } from '../models/processo.model.ts';
import { alterarViatura, apagarValores, contarViaturas, donosPorTratar, gravarDoFicheiro, gravarMarco, gravarValor, gravarViatura, listarValores, listarViaturas, marcarAvisadas, obterViatura, removerViatura, trancarViaturas, viaturaDaConsulta, type LinhaViatura } from '../models/viatura.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { CarroGaragem, ContasGaragem, DadosLoja, Dono, FiltroGaragem, MetaGaragem, PedidoViatura, ResumoGaragem, Viatura, ViaturaAberta } from '../types/garagem.types.ts';
import type { ResumoSemanal } from '../types/zona.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import { avaliar } from './avaliacao.service.ts';
import { confirmar, type ContextoEmails } from './confirmacao.service.ts';
import { comAvisos, type ContextoAvisos } from './notificacao.service.ts';
import { aosCentimos, simular } from './simulacao.service.ts';

const falta = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este carro já não está na garagem.');
const invalido = (campo: string, mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo, mensagem }]);
const donoDe = (conta: Conta): Dono => (conta.loja ? { conta: null, loja: conta.loja.id } : { conta: conta.id, loja: null });
/** A da loja é de todos, mas só muda quem gere o stock. */
export const podeMudar = (conta: Conta) => !conta.loja || pode(conta.tipo, 'stock:gerir');
function exigirMudar(conta: Conta) { if (!podeMudar(conta)) throw new ErroApi(403, 'SEM_PERMISSAO', 'Só o responsável e os gerentes podem mudar a garagem da loja.'); }

const diasDesde = (data: string, dia = hoje()) => Math.round((Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${data}T00:00:00Z`)) / 86_400_000);
const faseDe = (dias: number) => MARCOS.filter(m => dias >= m).length;
/** Os marcos que já passaram quando se regista o carro não dão aviso: quem o regista já o sabe. */
const marcoDe = (loja: DadosLoja | null) => (loja ? MARCOS[faseDe(diasDesde(loja.entradaEm)) - 1] ?? 0 : 0);

/** O lucro se se anunciar ao preço de mercado, com as contas de sempre. */
function lucroCom(l: DadosLoja, mercado: number, parado: number): number | null {
  if (l.precoCompra === null) return null;
  return simular({ perfil: 'lojista', operacao: 'vender', mediana: mercado, objetivo: 0, reparacao: (l.despesas ?? 0) + parado, preco: l.precoCompra, desconto: DESCONTO_PADRAO, iva: l.iva }).ganho!.valor;
}
function contasDe({ loja: l, primeiro, atual }: Pick<LinhaViatura, 'loja' | 'primeiro' | 'atual'>): ContasGaragem | null {
  if (!l) return null;
  const dias = diasDesde(l.entradaEm), custoParado = aosCentimos(dias * (l.custoDia ?? 0)), varios = primeiro && atual && primeiro.dia !== atual.dia;
  const lucroEntrada = primeiro && lucroCom(l, primeiro.mercado, 0), lucroHoje = atual && lucroCom(l, atual.mercado, custoParado);
  return {
    dias, fase: faseDe(dias), custoParado, desvalorizacao: varios ? aosCentimos(primeiro.mercado - atual.mercado) : null,
    precoComLucro: l.precoCompra !== null && l.objetivo !== null
      ? simular({ perfil: 'lojista', operacao: 'vender', mediana: atual?.mercado ?? l.precoCompra, objetivo: l.objetivo, objetivoEm: l.objetivoEm, reparacao: (l.despesas ?? 0) + custoParado, preco: l.precoCompra, desconto: DESCONTO_PADRAO, iva: l.iva }).valor : null,
    lucroEntrada, lucroHoje, lucroPerdido: lucroEntrada !== null && lucroHoje !== null ? lucroEntrada - lucroHoje : null,
  };
}
/** O que serve só para os avisos não sai daqui. */
function montar(l: LinhaViatura): Viatura {
  const v: Viatura & Partial<LinhaViatura> = { ...l, contas: contasDe(l) };
  delete v.marco; delete v.avisado; delete v.proximoAviso;
  return v;
}

function resumir(carros: Viatura[], dono: Dono): ResumoGaragem {
  const comValor = carros.flatMap(c => c.atual?.mercado ?? []), contas = carros.flatMap(c => c.contas ?? []), lucros = contas.flatMap(c => c.lucroPerdido ?? []), soma = (l: number[]) => aosCentimos(l.reduce((a, b) => a + b, 0));
  return {
    total: carros.length, maximo: dono.loja ? CARROS_POR_LOJA : CARROS_POR_CONTA, valor: soma(comValor), comValor: comValor.length,
    loja: dono.loja ? { fases: [0, 1, 2, 3].map(f => contas.filter(c => c.fase === f).length), custoParado: soma(contas.map(c => c.custoParado)), lucroPerdido: lucros.length ? soma(lucros) : null, comLucro: lucros.length } : null,
  };
}
const ORDENAR: Record<FiltroGaragem['ordem'], (a: Viatura, b: Viatura) => number> = {
  recentes: () => 0, parados: (a, b) => (b.contas?.dias ?? 0) - (a.contas?.dias ?? 0), valor: (a, b) => (b.atual?.mercado ?? 0) - (a.atual?.mercado ?? 0),
};
/** As contas precisam de todos os carros, e são no máximo algumas centenas: só depois se corta a página. */
export async function garagem(db: Db, conta: Conta, { dias, ordem, ...fatia }: FiltroGaragem & Fatia): Promise<{ carros: Viatura[]; meta: MetaGaragem }> {
  const dono = donoDe(conta), todos = (await listarViaturas(db, dono)).map(montar), escolhidos = todos.filter(c => !dias || (c.contas?.dias ?? 0) >= dias).sort(ORDENAR[ordem]);
  return { carros: escolhidos.slice(saltar(fatia), saltar(fatia) + fatia.porPagina), meta: { ...metaDaPagina(escolhidos.length, fatia), resumo: resumir(todos, dono) } };
}
export async function abrirViatura(db: Db, conta: Conta, id: string): Promise<ViaturaAberta> {
  const v = await obterViatura(db, donoDe(conta), id);
  if (!v) throw falta();
  return { ...montar(v), valores: await listarValores(db, id, VALORES_NO_GRAFICO) };
}

/** O preço de mercado de hoje, com as mesmas regras de uma consulta. */
async function medir(db: Db, id: string, c: CarroGaragem) {
  const { marca, modelo, ano, anoMin, anoMax, km, combustivel, caixa } = c, a = await avaliar(db, { operacao: 'vender', marca, modelo, ano, anoMin, anoMax, km, combustivel, caixa, preco: null, reparacao: 0 });
  await gravarValor(db, id, { dia: hoje(), mercado: a.precos?.mercado ?? null, anuncios: a.parecidos });
}
async function exigirLugar(db: Db, dono: Dono) {
  const maximo = dono.loja ? CARROS_POR_LOJA : CARROS_POR_CONTA;
  if (await contarViaturas(db, dono) >= maximo) throw new ErroApi(409, 'LIMITE_ATINGIDO', `A garagem está cheia: leva até ${maximo} carros.`);
}
/** Uma loja tem de dizer quando o carro entrou; um particular não tem dados de loja. */
function acertar(dono: Dono, p: PedidoViatura): PedidoViatura {
  if (dono.loja && !p.loja) throw invalido('loja.entradaEm', 'Indique quando o carro entrou no stand.');
  return dono.loja ? p : { ...p, loja: null };
}

export async function juntarViatura(ctx: ContextoEmails, conta: Conta, pedido: PedidoViatura): Promise<ViaturaAberta> {
  exigirMudar(conta);
  const { db } = ctx, dono = donoDe(conta), p = acertar(dono, pedido);
  await exigirLugar(db, dono);
  const id = await gravarViatura(db, dono, p, { marco: marcoDe(p.loja), hoje: hoje() });
  await medir(db, id, p);
  await confirmar(ctx, { tipo: 'na-garagem', id, conta: conta.id });
  return abrirViatura(db, conta, id);
}

const emLisboa = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' });
/** O preço de mercado do dia da consulta fica como primeiro valor. Guardar duas vezes a mesma consulta abre o carro que já lá está. */
export async function guardarDaConsulta(ctx: ContextoEmails, conta: Conta, consulta: string): Promise<ViaturaAberta> {
  exigirMudar(conta);
  const { db } = ctx;
  const aberta = await obterConsulta(db, quemAbre(conta), consulta), c = aberta?.consulta;
  if (!c || !aberta.comContas) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta consulta já não existe.');
  if (c.tipo === 'comparacao' || c.entrada.modelo === null || c.entrada.ano === null) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Só se guarda na garagem uma consulta com um modelo e um ano.');
  const dono = donoDe(conta), ja = await viaturaDaConsulta(db, dono, consulta);
  if (ja) return abrirViatura(db, conta, ja);
  await exigirLugar(db, dono);
  const { marca, modelo, ano, km, combustivel = null, caixa = null } = c.entrada, negocio = dono.loja ? await obterProcesso(db, dono.loja, consulta) : undefined;
  const p: PedidoViatura = {
    nome: c.nome, marca, modelo, ano, km, combustivel, caixa, aviso: 'mensal',
    // Ao comprar, vale o preço a que o negócio se fez e, antes disso, o que se pedia. Ao vender, o que se pagou.
    loja: dono.loja ? { entradaEm: hoje(), precoCompra: (operacaoDe(c) === 'comprar' && negocio?.processo.precoFinal) || precoDe(c) || null, despesas: c.contas?.reparacao ?? c.entrada.reparacao ?? null, objetivo: c.contas?.objetivo ?? null, objetivoEm: c.contas?.objetivoEm ?? 'euros', iva: c.contas?.iva ?? true, custoDia: null, anunciado: null } : null,
  };
  const id = await gravarViatura(db, dono, p, { marco: marcoDe(p.loja), consulta, hoje: hoje() }), dia = emLisboa.format(new Date(c.feitaEm));
  if (c.mercado) await gravarValor(db, id, { dia, mercado: c.mercado, anuncios: c.visto && 'avaliacao' in c.visto ? c.visto.avaliacao.parecidos : 0 });
  if (dia !== hoje() || !c.mercado) await medir(db, id, p);
  await confirmar(ctx, { tipo: 'na-garagem', id, conta: conta.id });
  return abrirViatura(db, conta, id);
}

/** Para a equipa do TabelAuto, com o ficheiro de uma loja já conferido. A referência do stand diz quais são os mesmos carros. */
export async function carregarNaGaragem(db: Db, loja: string, carros: CarroDoFicheiro[]): Promise<{ novos: number; atualizados: number }> {
  const dono: Dono = { conta: null, loja }, antes = await contarViaturas(db, dono);
  const ids = await emTransacao(db, async t => {
    const feitos: string[] = [];
    for (const { referencia, pedido } of carros) feitos.push(await gravarDoFicheiro(t, dono, pedido, { referencia, marco: marcoDe(pedido.loja) }));
    if (await contarViaturas(t, dono) > CARROS_POR_LOJA) throw new Error(`A garagem leva até ${CARROS_POR_LOJA} carros.`);
    return feitos;
  });
  for (const [i, id] of ids.entries()) await medir(db, id, carros[i]!.pedido);
  const novos = await contarViaturas(db, dono) - antes;
  return { novos, atualizados: carros.length - novos };
}

const CARRO = ['marca', 'modelo', 'ano', 'anoMin', 'anoMax', 'combustivel', 'caixa'] as const;
export async function mudarViatura(db: Db, conta: Conta, id: string, pedido: PedidoViatura): Promise<ViaturaAberta> {
  exigirMudar(conta);
  const dono = donoDe(conta), antes = await obterViatura(db, dono, id), p = acertar(dono, pedido);
  if (!antes || !await alterarViatura(db, dono, id, p, p.loja?.entradaEm === antes.loja?.entradaEm ? antes.marco : marcoDe(p.loja), hoje())) throw falta();
  const outro = CARRO.some(k => p[k] !== antes[k]);
  if (outro) await apagarValores(db, id);
  if (outro || p.km !== antes.km) await medir(db, id, p);
  return abrirViatura(db, conta, id);
}
export async function tirarViatura(db: Db, conta: Conta, id: string): Promise<null> {
  exigirMudar(conta);
  if (!await removerViatura(db, donoDe(conta), id)) throw falta();
  return null;
}

/** Mede os carros de um dono e dá os avisos do dia: um só para os valores e um só para os carros parados, por muitos que sejam. */
async function tratarDono(ctx: ContextoAvisos, dono: Dono, dia: string) {
  for (const v of await listarViaturas(ctx.db, dono)) if (!v.medidoEm || v.medidoEm <= somarDias(dia, -DIAS_ENTRE_VALORES) || (v.medidoEm < dia && ((v.proximoAviso && v.proximoAviso <= dia) || marcoDe(v.loja) > v.marco))) await medir(ctx.db, v.id, v);
  await comAvisos(ctx, { email: true }, async (t, avisar) => {
    await trancarViaturas(t, dono);
    const carros = await listarViaturas(t, dono), comValor = carros.filter(v => v.proximoAviso && v.proximoAviso <= dia), parados = carros.filter(v => marcoDe(v.loja) > v.marco);
    if (!comValor.length && !parados.length) return;
    const para = dono.conta ? [dono.conta] : (await pessoasCom(t, dono.loja!, funcoesCom('stock:gerir'))).map(p => p.id), comum = { para, email: true, ...(dono.loja && { loja: dono.loja }) }, nome = (v: LinhaViatura) => v.nome ?? nomeNaGaragem(v);
    if (comValor.length) {
      await marcarAvisadas(t, comValor.map(v => v.id), dia);
      await avisar({ ...comum, tipo: 'garagem-valor', dados: { total: comValor.length, carros: comValor.slice(0, CARROS_NO_AVISO).map(v => ({ id: v.id, carro: nome(v), mercado: v.atual?.mercado ?? null, antes: v.avisado })) } });
    }
    if (parados.length) {
      for (const v of parados) await gravarMarco(t, v.id, marcoDe(v.loja));
      const lista = parados.map(v => ({ v, contas: contasDe(v)! })).sort((a, b) => b.contas.dias - a.contas.dias).slice(0, CARROS_NO_AVISO);
      await avisar({ ...comum, tipo: 'garagem-parado', dados: { total: parados.length, carros: lista.map(({ v, contas }) => ({ id: v.id, carro: nome(v), dias: contas.dias, mercado: v.atual?.mercado ?? null, precoComLucro: contas.precoComLucro })) } });
    }
  });
}
/** Uma vez por dia. Um dono com um problema não impede os outros, e correr outra vez no mesmo dia não repete avisos. */
export async function tratarGaragens(ctx: ContextoAvisos, dia = hoje()) {
  for (const dono of await donosPorTratar(ctx.db, dia, { entreValores: DIAS_ENTRE_VALORES, marcos: MARCOS })) {
    try { await tratarDono(ctx, dono, dia); } catch (e: any) { console.error('Falha ao tratar uma garagem:', e?.code ?? e?.message); }
  }
}

/** Para o resumo semanal: o que está parado há 30 dias ou mais e o que se anuncia acima do preço de mercado. */
export async function resumoDaGaragem(db: Db, loja: string, linhas: number): Promise<Pick<ResumoSemanal, 'parados' | 'acima'>> {
  const carros = (await listarViaturas(db, { conta: null, loja })).map(v => ({ id: v.id, carro: v.nome ?? nomeNaGaragem(v), dias: v.loja ? diasDesde(v.loja.entradaEm) : 0, anunciado: v.loja?.anunciado ?? 0, mercado: v.atual?.mercado ?? 0 }));
  const parados = carros.filter(c => c.dias >= MARCOS[0]).sort((a, b) => b.dias - a.dias), acima = carros.filter(c => c.mercado && c.anunciado > c.mercado).sort((a, b) => b.anunciado / b.mercado - a.anunciado / a.mercado);
  return {
    parados: { total: parados.length, carros: parados.slice(0, linhas).map(({ id, carro, dias }) => ({ id, carro, dias })) },
    acima: { total: acima.length, carros: acima.slice(0, linhas).map(({ id, carro, anunciado, mercado }) => ({ id, carro, anunciado, mercado })) },
  };
}
