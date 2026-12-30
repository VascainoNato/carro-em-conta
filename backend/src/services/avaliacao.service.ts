import { ANO_MAXIMO, ANO_MINIMO, ANOS_DO_INTERVALO, ANOS_NO_GRAFICO, DESCONTO_PADRAO, DISPERSAO_MAXIMA, MINIMO_ANUNCIOS, MINIMO_POR_BARRA, PARECIDOS_MINIMO, PARECIDOS_NA_LISTA, PARECIDOS_SUFICIENTES, PASSOS_PARECIDOS, VENDA_A_STAND } from '../config/regras.ts';
import { hoje } from '../config/datas.ts';
import { nomeVersao, separarVersao } from '../config/versoes.ts';
import { agruparCatalogo, calcularPrecos, dentroDe, escolherPorVersao, ordenarPorDistancia, precosPorAno, precosPorKm, semEstes } from '../hooks/avaliacao.hook.ts';
import { lembrar } from '../hooks/cache.hook.ts';
import { detalhar, modelosProximos } from '../hooks/relatorio.hook.ts';
import { avaliarIntervalo, avisoLargo, precosPorModelo, temIntervalo } from '../hooks/intervalo.hook.ts';
import { agruparPrecos, contarProximidade, distanciaDe, tratarVeiculo } from '../hooks/mercado.hook.ts';
import { listarCatalogo } from '../models/catalogo.model.ts';
import { precosDosModelos, veiculosEntreAnos } from '../models/mercado.model.ts';
import type { AnalisePreco, Avaliacao, EntradaAvaliacao, MarcaCatalogo, Precos } from '../types/avaliacao.types.ts';
import type { Db } from '../types/db.types.ts';
import { anos, lerDistancias, recolha } from './mercado.service.ts';
import { avaliarVenda } from '../hooks/venda.hook.ts';
import { aosCentimos } from './simulacao.service.ts';

const AVISO_POUCOS = 'Há poucos veículos semelhantes à venda. Use este preço só como orientação.';
const AVISO_DISPERSO = 'Os preços destes veículos são muito diferentes entre si. Pode haver versões que não se comparam, por isso veja a lista antes de decidir.';
const avisoAlargado = (e: EntradaAvaliacao) => `Alargámos ${e.ano === null ? 'os quilómetros' : e.km === null ? 'o ano' : 'o ano e os quilómetros'} para encontrar veículos suficientes.`;
const AVISO_INTERVALO_CURTO = 'Há poucos veículos à venda dentro do intervalo que indicou. Alargue-o para ter um preço mais fiável.';
const AVISO_VARIOS_MODELOS = 'Este preço junta modelos diferentes. Escolha um modelo para ter um valor mais exato.';
const AVISO_SEM_KM = 'Este preço junta veículos com qualquer quilometragem. Indique os quilómetros para ter um valor mais exato.';
const ORDEM_PARECIDOS = ' Os mais semelhantes ao seu aparecem primeiro na lista.';
const AVISO_SEM_VERSAO = 'Há muito poucos veículos desta versão à venda. Escolha “Todas as versões” para comparar com todas.';
const avisoJuntas = (versao: string, juntas: string[]) => `Há poucos ${versao} à venda. Juntámos ${juntas.length > 1 ? 'as versões mais próximas' : 'a versão mais próxima'}: ${juntas.join(', ')}.`;
const AVISO_MENOS_KM = 'Todos os veículos semelhantes têm menos quilómetros do que este. O preço certo pode ser um pouco mais baixo.';
const AVISO_MAIS_KM = 'Todos os veículos semelhantes têm mais quilómetros do que este. O preço certo pode ser um pouco mais alto.';
const AVISO_BARATO = 'É mais barato do que todos os veículos semelhantes. Confirme o estado, o histórico e os documentos antes de pagar.';

export const catalogo = (db: Db): Promise<MarcaCatalogo[]> => lembrar(db, 'catalogo', null, async () => agruparCatalogo(await listarCatalogo(db)));

const AVISO_ANUNCIO_BARATO = 'É mais barato do que todos os veículos semelhantes.';
/** Um anúncio compara-se com o mercado: diz-se onde está o preço, e não se é bom. */
const NO_MERCADO: Partial<Record<AnalisePreco['codigo'], string>> = { 'bom-preco': 'Abaixo do mercado', 'preco-normal': 'Dentro do mercado', caro: 'Acima do mercado' };

function avaliarPedido(total: number, p: Precos): Pick<AnalisePreco, 'codigo' | 'mensagem'> {
  if (total <= p.baixo) return { codigo: 'bom-preco', mensagem: 'Bom preço' };
  return total <= p.alto ? { codigo: 'preco-normal', mensagem: 'Preço normal' } : { codigo: 'caro', mensagem: 'Caro' };
}

/** Compara o carro do utilizador com os parecidos que estão à venda. "proprio" é o anúncio que se está a avaliar: não conta para nenhum preço. */
export async function avaliar(db: Db, e: EntradaAvaliacao, proprio?: Parameters<typeof semEstes>[1]): Promise<Avaliacao> {
  const maisAnos = PASSOS_PARECIDOS.at(-1)!.anos, comIntervalo = e.ano === null || temIntervalo(e.kmMin, e.kmMax), semKm = e.km === null && !temIntervalo(e.kmMin, e.kmMax);
  const [anoMin, anoMax] = e.ano === null ? [e.anoMin ?? ANO_MINIMO, e.anoMax ?? ANO_MAXIMO] : [e.ano - maisAnos, e.ano + maisAnos];
  const filtro = { marca: e.marca, modelo: e.modelo, combustivel: e.combustivel, caixa: e.caixa };
  const { modelo, variante } = e.modelo === null ? { modelo: null, variante: null } : separarVersao(e.modelo);
  const [distancias, todos, anosDoModelo, dia] = await Promise.all([lerDistancias(db, e.concelho), veiculosEntreAnos(db, { ...filtro, modelo }, anoMin, anoMax), anos(db, filtro), recolha(db)]);
  const { carros, criterio, parecidos: escolhidos, passo, juntas } = escolherPorVersao(proprio ? semEstes(todos, proprio) : todos, e, variante);
  const porAno = proprio ? precosPorAno(carros) : anosDoModelo;
  // Quem dá um orçamento quer ver primeiro os carros que cabem nele.
  const cabe = (c: { preco: number }) => dentroDe(c.preco, e.precoMin, e.precoMax);
  const parecidos = e.operacao === 'comprar' && temIntervalo(e.precoMin, e.precoMax) ? [...escolhidos.filter(cabe), ...escolhidos.filter(c => !cabe(c))] : escolhidos;
  const valores = parecidos.map(c => c.preco).sort((a, b) => a - b);
  const precos = valores.length >= PARECIDOS_MINIMO ? calcularPrecos(valores) : null;

  let analise: AnalisePreco | null = null;
  if (precos && e.preco !== null) {
    const total = aosCentimos(e.preco + (e.operacao === 'comprar' ? e.reparacao : 0));
    analise = {
      total, diferenca: aosCentimos(total - precos.mercado), maisBaratos: valores.filter(v => v < total).length,
      ...(e.operacao === 'comprar' ? avaliarPedido(total, precos) : avaliarVenda(total, precos.mercado) as Pick<AnalisePreco, 'codigo' | 'mensagem'>),
    };
  }
  if (analise && proprio) analise.mensagem = NO_MERCADO[analise.codigo] ?? analise.mensagem;
  const proximos = precos && modelo !== null && e.operacao === 'comprar' ? modelosProximos(await lembrar(db, 'modelos', null, () => precosDosModelos(db)), { ...e, modelo }, precos.mercado) : [];
  const largo = e.ano === null ? avisoLargo(e.anoMin, e.anoMax, Number(hoje().slice(0, 4))) : null;
  const anosDoGrafico = porAno.filter(p => p.anuncios >= MINIMO_POR_BARRA && (e.ano === null ? dentroDe(p.ano, anoMin, anoMax) : Math.abs(p.ano - e.ano) <= ANOS_NO_GRAFICO));
  return {
    parecidos: parecidos.length, criterio, precos, analise,
    intervalo: precos && avaliarIntervalo(e, precos, valores), porModelo: precos && modelo === null ? precosPorModelo(parecidos) : [],
    venda: precos && e.operacao === 'vender' ? {
      depoisDeNegociar: Math.round(precos.mercado * (1 - DESCONTO_PADRAO)),
      stand: { de: Math.round(precos.mercado * VENDA_A_STAND.de), ate: Math.round(precos.mercado * VENDA_A_STAND.ate) },
    } : null,
    // Com meia dúzia de carros, a lista diz mais do que um gráfico.
    faixas: valores.length >= PARECIDOS_SUFICIENTES ? agruparPrecos(valores, analise?.total) : [],
    porAno: anosDoGrafico.slice(-ANOS_DO_INTERVALO),
    porKm: precosPorKm(carros.filter(c => e.ano === null || dentroDe(c.ano!, Math.min(criterio.anoMin!, e.ano - 1), Math.max(criterio.anoMax!, e.ano + 1)))),
    veiculos: (distancias.length ? ordenarPorDistancia(parecidos, c => distanciaDe(c, distancias), PARECIDOS_NA_LISTA) : parecidos.slice(0, PARECIDOS_NA_LISTA))
      .map(c => tratarVeiculo(c, distancias)),
    proximidade: contarProximidade(distancias, parecidos.length, parecidos.filter(c => distanciaDe(c, distancias) === 0).length, parecidos.filter(c => c.distrito === null).length),
    detalhe: precos && detalhar({ entrada: { ...e, modelo }, carros, parecidos, precos, criterio, passo, recolha: dia, proximos }),
    avisos: [
      ...(largo ? [largo] : []),
      ...(precos && modelo === null ? [AVISO_VARIOS_MODELOS] : []),
      ...(precos && semKm ? [AVISO_SEM_KM] : []),
      ...(comIntervalo && valores.length < MINIMO_ANUNCIOS ? [AVISO_INTERVALO_CURTO] : []),
      ...(variante && !precos ? [AVISO_SEM_VERSAO] : []),
      ...(variante && precos && juntas.length ? [avisoJuntas(nomeVersao(modelo!, variante), juntas.map(v => nomeVersao(modelo!, v)))] : []),
      ...(!comIntervalo && precos && valores.length < MINIMO_ANUNCIOS ? [AVISO_POUCOS] : []),
      ...(precos && precos.alto > precos.baixo * DISPERSAO_MAXIMA ? [AVISO_DISPERSO] : []),
      ...(precos && e.km !== null && parecidos.every(c => c.km! < e.km!) ? [AVISO_MENOS_KM] : []),
      ...(precos && e.km !== null && parecidos.every(c => c.km! > e.km!) ? [AVISO_MAIS_KM] : []),
      ...(precos && passo >= 3 ? [avisoAlargado(e) + (distancias.length ? '' : ORDEM_PARECIDOS)] : []),
      ...(e.operacao === 'comprar' && precos && e.preco !== null && e.preco < valores[0]! ? [proprio ? AVISO_ANUNCIO_BARATO : AVISO_BARATO] : []),
    ],
  };
}
