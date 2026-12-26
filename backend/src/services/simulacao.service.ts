import { FOLGA_COMPRA, FOLGA_VENDA_APERTADA, FOLGA_VENDA_NORMAL, IVA, VENDA_A_STAND } from '../config/regras.ts';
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

/** Lucro do lojista. Sem margem positiva não há IVA a pagar. */
function lucroLojista(e: EntradaSimulacao, preco: number) {
  const margem = vendaEsperada(e) - preco;
  return margem / (margem > 0 ? fatorIva(e) : 1) - e.reparacao;
}

function avisosLojista(e: EntradaSimulacao) {
  if (!e.iva) return [];
  return e.preco !== null && vendaEsperada(e) - e.preco <= 0 ? [AVISO_IVA, AVISO_SEM_MARGEM] : [AVISO_IVA];
}

/** Arredonda ao cêntimo: 10000 x 1,005 dá 10049,999... e excluiria o próprio limite. */
const comFolga = (base: number, folga: number) => Math.round(base * (1 + folga) * 100) / 100;

/** Compara com o máximo já arredondado, o mesmo valor que o utilizador vê. */
export function avaliarCompra(preco: number, maximo: number): Veredicto {
  if (preco <= maximo) return { codigo: 'compensa', mensagem: 'Compensa' };
  if (preco <= comFolga(maximo, FOLGA_COMPRA))
    return { codigo: 'so-se-baixar', mensagem: `Só se baixar ${euros(Math.ceil(preco - maximo))}` };
  return { codigo: 'acima-do-limite', mensagem: 'Acima do limite' };
}

export function avaliarVenda(anunciar: number, mediana: number): Veredicto {
  if (anunciar <= comFolga(mediana, FOLGA_VENDA_NORMAL)) return { codigo: 'cabe-no-mercado', mensagem: 'Cabe no mercado' };
  if (anunciar <= comFolga(mediana, FOLGA_VENDA_APERTADA)) return { codigo: 'apertado', mensagem: 'Possível, mas apertado' };
  return { codigo: 'dificil', mensagem: 'Difícil' };
}

function lojistaCompra(e: EntradaSimulacao): Simulacao {
  const custos = e.objetivo + e.reparacao;
  const maximo = Math.round(vendaEsperada(e) - fatorIva(e) * custos);
  return {
    valor: maximo,
    rotulo: 'Preço máximo a pagar',
    ganho: e.preco === null ? null : { rotulo: 'Lucro ao preço pedido', valor: Math.round(lucroLojista(e, e.preco)) },
    veredicto: e.preco === null ? null : avaliarCompra(e.preco, maximo),
    contas: [
      parcela('Mediana anunciada', e.mediana),
      parcela('Desconto de negociação', -e.mediana * e.desconto),
      parcela('Lucro pretendido', -e.objetivo),
      parcela('Reparações e despesas', -e.reparacao),
      ...(e.iva ? [parcela('IVA sobre a margem', -IVA * custos)] : []),
      resultado('Preço máximo a pagar', maximo),
    ],
    vendaAStand: null,
    avisos: [...avisosLojista(e), ...(maximo <= 0 ? [AVISO_IMPOSSIVEL] : [])],
  };
}

function lojistaVende(e: EntradaSimulacao): Simulacao {
  if (e.preco === null) throw new Error('Falta o preço pago pelo carro.');
  const custos = e.objetivo + e.reparacao;
  const antesDoDesconto = e.preco + fatorIva(e) * custos;
  const anunciar = Math.round(antesDoDesconto / (1 - e.desconto));
  return {
    valor: anunciar,
    rotulo: 'Preço a anunciar',
    ganho: { rotulo: 'Lucro se anunciar pela mediana', valor: Math.round(lucroLojista(e, e.preco)) },
    veredicto: avaliarVenda(anunciar, e.mediana),
    contas: [
      parcela('Preço pago', e.preco),
      parcela('Lucro pretendido', e.objetivo),
      parcela('Reparações e despesas', e.reparacao),
      ...(e.iva ? [parcela('IVA sobre a margem', IVA * custos)] : []),
      parcela('Margem para negociar', anunciar - antesDoDesconto),
      resultado('Preço a anunciar', anunciar),
    ],
    vendaAStand: null,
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
      parcela('Quanto quer poupar', -e.objetivo),
      parcela('Reparações e despesas', -e.reparacao),
      resultado('Máximo a oferecer', maximo),
    ],
    vendaAStand: null,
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
    vendaAStand: { de: Math.round(e.mediana * VENDA_A_STAND.de), ate: Math.round(e.mediana * VENDA_A_STAND.ate) },
    avisos: [AVISO_STAND],
  };
}

const CENARIOS = {
  lojista: { comprar: lojistaCompra, vender: lojistaVende },
  particular: { comprar: particularCompra, vender: particularVende },
};

export const simular = (e: EntradaSimulacao): Simulacao => CENARIOS[e.perfil][e.operacao](e);
