import { CENARIOS_DE_VENDA, DESCONTO_PADRAO, FOLGA_COMPRA, IVA, VENDA_A_STAND } from '../config/regras.ts';
import { avaliarVenda, comFolga } from '../hooks/venda.hook.ts';
import type { EntradaSimulacao, LinhaConta, Simulacao, Veredicto } from '../types/simulacao.types.ts';

const AVISO_IVA = 'O IVA é calculado de forma simplificada sobre a margem. Confirme o valor com o seu contabilista.';
const AVISO_SEM_MARGEM = 'Não há margem positiva a tributar, por isso o lucro não inclui IVA.';
const AVISO_IMPOSSIVEL = 'Com estes valores, nenhum preço de compra permite atingir o objetivo.';
const AVISO_STAND = 'O valor de venda a um stand é uma estimativa baseada numa regra prática.';

const euros = (v: number) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.')} €`;
/** Somar decimais deixa restos como 0,30000000000000004. */
export const aosCentimos = (v: number) => Math.round(v * 100) / 100;
const parcela = (rotulo: string, valor: number): LinhaConta => ({ rotulo, valor: aosCentimos(valor), tipo: 'parcela' });
const resultado = (rotulo: string, valor: number): LinhaConta => ({ rotulo, valor: Math.round(valor), tipo: 'resultado' });

/** S = A x (1 - d) */
const vendaEsperada = (e: EntradaSimulacao) => e.mediana * (1 - e.desconto);
const fatorIva = (e: EntradaSimulacao) => (e.perfil === 'lojista' && e.iva ? 1 + IVA : 1);

/** O que o lojista gasta: o carro, as reparações e as despesas. Ao comprar sem saber o preço, conta o máximo que pode pagar. */
function custoLojista(e: EntradaSimulacao) {
  if (e.operacao === 'vender' && e.preco !== null) return e.preco + e.reparacao;
  const f = fatorIva(e), venda = vendaEsperada(e);
  // Em percentagem, o lucro depende do preço de compra, que é o que se procura: P = S - f x (g x (P + R) + R), resolvido em ordem a P.
  const g = e.objetivo / 100;
  return (e.objetivoEm === 'percentagem' ? (venda - f * e.reparacao * (1 + g)) / (1 + f * g) : venda - f * (emEuros(e) + e.reparacao)) + e.reparacao;
}

/** O lucro que o lojista quer, sempre em euros. As contas a seguir são iguais em todos os casos. */
function emEuros(e: EntradaSimulacao): number {
  const g = e.objetivo / 100;
  if (e.objetivoEm === 'percentagem') return Math.max(0, custoLojista(e) * g);
  if (e.objetivoEm !== 'percentagem-venda') return e.objetivo;
  if (e.operacao === 'comprar' || e.preco === null) return vendaEsperada(e) * g;
  // Ao vender, o lucro depende do preço de venda, que é o que se procura: S = P + f x (g x S + R), resolvido em ordem a S.
  const f = fatorIva(e);
  return (e.preco + f * e.reparacao) / (1 - f * g) * g;
}

const percentagem = (parte: number, todo: number) => Math.round(parte / todo * 1000) / 10;
/** O mesmo lucro visto dos dois lados: sobre o que se gastou e sobre o que se recebe, já com a negociação. */
function lucroDe(e: EntradaSimulacao, objetivo: number): Simulacao['lucro'] {
  const custo = custoLojista(e), venda = e.operacao === 'vender' ? custo + objetivo + (fatorIva(e) - 1) * (objetivo + e.reparacao) : vendaEsperada(e);
  return custo > e.reparacao && venda > 0 ? { valor: Math.round(objetivo), doCusto: percentagem(objetivo, custo), daVenda: percentagem(objetivo, venda) } : null;
}
const DE_QUE = { percentagem: 'do custo', 'percentagem-venda': 'da venda' };
const rotuloLucro = (e: EntradaSimulacao) => (e.objetivoEm && e.objetivoEm !== 'euros' ? `Lucro pretendido (${String(e.objetivo).replace('.', ',')}% ${DE_QUE[e.objetivoEm]})` : 'Lucro pretendido');

/** Lucro do lojista. Sem margem positiva não há IVA a pagar. */
function lucroLojista(e: EntradaSimulacao, preco: number, venda = vendaEsperada(e)) {
  const margem = venda - preco;
  return margem / (margem > 0 ? fatorIva(e) : 1) - e.reparacao;
}

/** Sem nenhum preço possível não há contas a mostrar. */
function cenariosDe(e: EntradaSimulacao, maximo: number | null): Simulacao['cenarios'] {
  const custo = e.preco ?? maximo;
  if (custo === null || custo <= 0) return null;
  return {
    custo, comMaximo: e.preco === null,
    vendas: CENARIOS_DE_VENDA.map(abaixo => { const venda = Math.round(e.mediana * (1 - abaixo)); return { abaixo, venda, lucro: Math.round(lucroLojista(e, custo, venda)) }; }),
    // A margem tem de pagar as despesas e o IVA dela.
    semLucro: Math.ceil(aosCentimos(custo + fatorIva(e) * e.reparacao)),
  };
}

function avisosLojista(e: EntradaSimulacao) {
  if (!e.iva) return [];
  return e.preco !== null && vendaEsperada(e) - e.preco <= 0 ? [AVISO_IVA, AVISO_SEM_MARGEM] : [AVISO_IVA];
}

/** Compara com o máximo já arredondado, o mesmo valor que o utilizador vê. */
export function avaliarCompra(preco: number, maximo: number): Veredicto {
  if (preco <= maximo) return { codigo: 'compensa', mensagem: 'Compensa' };
  if (preco <= comFolga(maximo, FOLGA_COMPRA))
    return { codigo: 'so-se-baixar', mensagem: `Só se baixar ${euros(Math.ceil(preco - maximo))}` };
  return { codigo: 'acima-do-limite', mensagem: 'Acima do limite' };
}

function lojistaCompra(e: EntradaSimulacao): Simulacao {
  const objetivo = emEuros(e), custos = objetivo + e.reparacao;
  const maximo = Math.round(vendaEsperada(e) - fatorIva(e) * custos);
  return {
    valor: maximo,
    rotulo: 'Preço máximo a pagar',
    ganho: e.preco === null ? null : { rotulo: 'Lucro ao preço pedido', valor: Math.round(lucroLojista(e, e.preco)) },
    veredicto: e.preco === null ? null : avaliarCompra(e.preco, maximo),
    contas: [
      parcela('Mediana anunciada', e.mediana),
      parcela('Desconto de negociação', -e.mediana * e.desconto),
      parcela(rotuloLucro(e), -objetivo),
      parcela('Reparações e despesas', -e.reparacao),
      ...(e.iva ? [parcela('IVA sobre a margem', -IVA * custos)] : []),
      resultado('Preço máximo a pagar', maximo),
    ],
    lucro: lucroDe(e, objetivo),
    vendaAStand: null, cenarios: cenariosDe(e, maximo),
    avisos: [...avisosLojista(e), ...(maximo <= 0 ? [AVISO_IMPOSSIVEL] : [])],
  };
}

function lojistaVende(e: EntradaSimulacao): Simulacao {
  if (e.preco === null) throw new Error('Falta o preço pago pelo veículo.');
  const objetivo = emEuros(e), custos = objetivo + e.reparacao;
  const antesDoDesconto = e.preco + fatorIva(e) * custos;
  const anunciar = Math.round(antesDoDesconto / (1 - e.desconto));
  return {
    valor: anunciar,
    rotulo: 'Preço a anunciar',
    ganho: { rotulo: 'Lucro se anunciar pela mediana', valor: Math.round(lucroLojista(e, e.preco)) },
    veredicto: avaliarVenda(anunciar, e.mediana),
    contas: [
      parcela('Preço pago', e.preco),
      parcela(rotuloLucro(e), objetivo),
      parcela('Reparações e despesas', e.reparacao),
      ...(e.iva ? [parcela('IVA sobre a margem', IVA * custos)] : []),
      parcela('Margem para negociar', anunciar - antesDoDesconto),
      resultado('Preço a anunciar', anunciar),
    ],
    lucro: lucroDe(e, objetivo),
    vendaAStand: null, cenarios: cenariosDe(e, null),
    avisos: avisosLojista(e),
  };
}

function particularCompra(e: EntradaSimulacao): Simulacao {
  const maximo = Math.round(e.mediana - e.objetivo - e.reparacao);
  return {
    valor: maximo,
    rotulo: 'Máximo a oferecer',
    ganho: null,
    veredicto: e.preco === null ? null : avaliarCompra(e.preco, maximo),
    contas: [
      parcela('Mediana anunciada', e.mediana),
      ...(e.objetivo ? [parcela('Quanto quer poupar', -e.objetivo)] : []),
      parcela('Reparações e despesas', -e.reparacao),
      resultado('Máximo a oferecer', maximo),
    ],
    lucro: null,
    vendaAStand: null, cenarios: null,
    avisos: maximo <= 0 ? [AVISO_IMPOSSIVEL] : [],
  };
}

function particularVende(e: EntradaSimulacao): Simulacao {
  const antesDoDesconto = e.objetivo + e.reparacao;
  const anunciar = Math.round(antesDoDesconto / (1 - e.desconto));
  return {
    valor: anunciar,
    rotulo: 'Preço a anunciar',
    ganho: { rotulo: 'Recebe se anunciar pela mediana', valor: Math.round(vendaEsperada(e) - e.reparacao) },
    veredicto: avaliarVenda(anunciar, e.mediana),
    contas: [
      parcela('Quanto quer receber', e.objetivo),
      parcela('Reparações e despesas', e.reparacao),
      parcela('Margem para negociar', anunciar - antesDoDesconto),
      resultado('Preço a anunciar', anunciar),
    ],
    lucro: null,
    vendaAStand: { de: Math.round(e.mediana * VENDA_A_STAND.de), ate: Math.round(e.mediana * VENDA_A_STAND.ate) }, cenarios: null,
    avisos: [AVISO_STAND],
  };
}

const CENARIOS = {
  lojista: { comprar: lojistaCompra, vender: lojistaVende },
  particular: { comprar: particularCompra, vender: particularVende },
};

/** O lucro de um negócio feito, com o preço final. Ao vender, conta o que se pagou; ao comprar, o que se espera receber ao preço de mercado do dia da consulta. Null se faltar um deles. */
export function lucroDoNegocio(n: { operacao: 'comprar' | 'vender'; reparacao: number; iva: boolean; pago: number | null; mediana: number | null }, final: number): number | null {
  const outro = n.operacao === 'vender' ? n.pago : n.mediana;
  if (!outro) return null;
  const e: EntradaSimulacao = { perfil: 'lojista', operacao: n.operacao, mediana: n.mediana ?? 0, objetivo: 0, reparacao: n.reparacao, preco: null, desconto: DESCONTO_PADRAO, iva: n.iva };
  return Math.round(n.operacao === 'vender' ? lucroLojista(e, outro, final) : lucroLojista(e, final));
}

export const simular = (e: EntradaSimulacao): Simulacao => CENARIOS[e.perfil][e.operacao](e);
