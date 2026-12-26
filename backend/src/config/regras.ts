/** Regras de negócio com valor fixo, num só sítio para serem fáceis de rever. */
export const DESCONTO_PADRAO = 0.05;
export const IVA = 0.23;
/** Quanto acima do limite de compra ainda se considera negociável. */
export const FOLGA_COMPRA = 0.06;
/** Quanto acima da mediana um preço de venda ainda cabe no mercado, ou é possível mas apertado. */
export const FOLGA_VENDA_NORMAL = 0.005;
export const FOLGA_VENDA_APERTADA = 0.06;
/** Regra prática do que um stand costuma pagar a um particular, em parte da mediana. */
export const VENDA_A_STAND = { de: 0.62, ate: 0.7 };

/** Abaixo disto o site avisa que há poucos dados. */
export const MINIMO_ANUNCIOS = 15;
/** Saídas do mercado necessárias para mostrar os dias até sair. */
export const MINIMO_SAIDAS = 10;
/** Dias de recolha necessários para mostrar a evolução do preço. */
export const MINIMO_DIAS_HISTORICO = 7;
export const DIAS_EVOLUCAO = 90;
/** Um ano só entra na diferença entre anos com pelo menos estes anúncios. */
export const MINIMO_POR_ANO = 5;
export const FAIXAS_KM = [0, 50_000, 100_000, 150_000, 200_000];
/** Barras do gráfico de preços, no máximo, e as larguras possíveis de cada uma. */
export const MAXIMO_FAIXAS = 7;
export const LARGURAS_FAIXA = [250, 500, 1000, 2000, 2500, 5000, 10_000, 20_000, 50_000, 100_000, 1_000_000];
/** Parecença mínima, de 0 a 1, para aceitar um modelo escrito com erros. */
export const PARECENCA_MINIMA = 0.5;

/** Carros parecidos: começa apertado e alarga até haver exemplos suficientes. A margem de km é a maior das duas. */
export const PASSOS_PARECIDOS = [
  { anos: 0, percentagem: 0.15, km: 15_000 },
  { anos: 1, percentagem: 0.2, km: 20_000 },
  { anos: 1, percentagem: 0.3, km: 30_000 },
  { anos: 2, percentagem: 0.3, km: 40_000 },
  { anos: 2, percentagem: 0.5, km: 60_000 },
  { anos: 3, percentagem: 0.5, km: 80_000 },
];
export const PARECIDOS_SUFICIENTES = 8;
/** Com menos do que isto não se dá um preço. */
export const PARECIDOS_MINIMO = 3;
/** Quando o preço alto (3.º quartil) passa este número de vezes o baixo (1.º quartil), o preço do meio pode juntar versões que não se comparam. */
export const DISPERSAO_MAXIMA = 2;
/** Um ano de diferença pesa tanto como estes km, ao ordenar os mais parecidos. */
export const KM_POR_ANO = 15_000;
export const PARECIDOS_NA_LISTA = 12;
/** Um ano ou uma faixa de km só entra nos gráficos com pelo menos estes carros. */
export const MINIMO_POR_BARRA = 3;
/** Anos mostrados para cada lado do ano do carro. */
export const ANOS_NO_GRAFICO = 3;
