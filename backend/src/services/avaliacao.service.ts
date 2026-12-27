import { ANOS_NO_GRAFICO, DESCONTO_PADRAO, DISPERSAO_MAXIMA, MINIMO_ANUNCIOS, MINIMO_POR_BARRA, PARECIDOS_MINIMO, PARECIDOS_NA_LISTA, PARECIDOS_SUFICIENTES, PASSOS_PARECIDOS, VENDA_A_STAND } from '../config/regras.ts';
import { nomeVersao, separarVersao } from '../config/versoes.ts';
import { agruparCatalogo, calcularPrecos, escolherPorVersao, ordenarPorDistancia, precosPorKm } from '../hooks/avaliacao.hook.ts';
import { agruparPrecos, contarProximidade, distanciaDe, tratarVeiculo } from '../hooks/mercado.hook.ts';
import { listarCatalogo } from '../models/catalogo.model.ts';
import { medianaPorAno, veiculosEntreAnos } from '../models/mercado.model.ts';
import type { AnalisePreco, Avaliacao, EntradaAvaliacao, MarcaCatalogo, Precos } from '../types/avaliacao.types.ts';
import type { Db } from '../types/db.types.ts';
import { lerDistancias } from './mercado.service.ts';
import { aosCentimos, avaliarVenda } from './simulacao.service.ts';

const AVISO_POUCOS = 'Há poucos carros semelhantes à venda. Use este preço só como orientação.';
const AVISO_DISPERSO = 'Os preços destes carros são muito diferentes entre si. Pode haver versões que não se comparam, por isso veja a lista antes de decidir.';
const AVISO_ALARGADO = 'Alargámos o ano e os quilómetros para encontrar carros suficientes.';
const ORDEM_PARECIDOS = ' Os mais semelhantes ao seu aparecem primeiro na lista.';
const AVISO_SEM_VERSAO = 'Há muito poucos carros desta versão à venda. Escolha “Não sei a versão” para comparar com todas.';
const avisoJuntas = (versao: string, juntas: string[]) => `Há poucos ${versao} à venda. Juntámos ${juntas.length > 1 ? 'as versões mais próximas' : 'a versão mais próxima'}: ${juntas.join(', ')}.`;
const AVISO_MENOS_KM = 'Todos os carros semelhantes têm menos quilómetros do que este. O preço certo pode ser um pouco mais baixo.';
const AVISO_MAIS_KM = 'Todos os carros semelhantes têm mais quilómetros do que este. O preço certo pode ser um pouco mais alto.';
const AVISO_BARATO = 'É mais barato do que todos os carros semelhantes. Confirme o estado, o histórico e os documentos antes de pagar.';

export const catalogo = async (db: Db): Promise<MarcaCatalogo[]> => agruparCatalogo(await listarCatalogo(db));

function avaliarPedido(total: number, p: Precos): Pick<AnalisePreco, 'codigo' | 'mensagem'> {
  if (total <= p.baixo) return { codigo: 'bom-preco', mensagem: 'Bom preço' };
  return total <= p.alto ? { codigo: 'preco-normal', mensagem: 'Preço normal' } : { codigo: 'caro', mensagem: 'Caro' };
}

/** Compara o carro do utilizador com os parecidos que estão à venda. */
export async function avaliar(db: Db, e: EntradaAvaliacao): Promise<Avaliacao> {
  const maisAnos = PASSOS_PARECIDOS.at(-1)!.anos;
  const filtro = { marca: e.marca, modelo: e.modelo, combustivel: e.combustivel, caixa: e.caixa };
  const { modelo, variante } = separarVersao(e.modelo);
  const [distancias, brutos, porAno] = await Promise.all([lerDistancias(db, e.concelho), veiculosEntreAnos(db, { ...filtro, modelo }, e.ano - maisAnos, e.ano + maisAnos), medianaPorAno(db, filtro)]);
  const { carros, criterio, parecidos, passo, juntas } = escolherPorVersao(brutos, e, variante);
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
  return {
    parecidos: parecidos.length, criterio, precos, analise,
    venda: precos && e.operacao === 'vender' ? {
      depoisDeNegociar: Math.round(precos.mercado * (1 - DESCONTO_PADRAO)),
      stand: { de: Math.round(precos.mercado * VENDA_A_STAND.de), ate: Math.round(precos.mercado * VENDA_A_STAND.ate) },
    } : null,
    // Com meia dúzia de carros, a lista diz mais do que um gráfico.
    faixas: valores.length >= PARECIDOS_SUFICIENTES ? agruparPrecos(valores, analise?.total) : [],
    porAno: porAno.filter(p => p.anuncios >= MINIMO_POR_BARRA && Math.abs(p.ano - e.ano) <= ANOS_NO_GRAFICO),
    porKm: precosPorKm(carros.filter(c => c.ano! >= Math.min(criterio.anoMin, e.ano - 1) && c.ano! <= Math.max(criterio.anoMax, e.ano + 1))),
    veiculos: (distancias.length ? ordenarPorDistancia(parecidos, c => distanciaDe(c, distancias), PARECIDOS_NA_LISTA) : parecidos.slice(0, PARECIDOS_NA_LISTA))
      .map(c => tratarVeiculo(c, distancias)),
    proximidade: contarProximidade(distancias, parecidos.length, parecidos.filter(c => distanciaDe(c, distancias) === 0).length, parecidos.filter(c => c.distrito === null).length),
    avisos: [
      ...(variante && !precos ? [AVISO_SEM_VERSAO] : []),
      ...(variante && precos && juntas.length ? [avisoJuntas(nomeVersao(modelo, variante), juntas.map(v => nomeVersao(modelo, v)))] : []),
      ...(precos && valores.length < MINIMO_ANUNCIOS ? [AVISO_POUCOS] : []),
      ...(precos && precos.alto > precos.baixo * DISPERSAO_MAXIMA ? [AVISO_DISPERSO] : []),
      ...(precos && parecidos.every(c => c.km! < e.km) ? [AVISO_MENOS_KM] : []),
      ...(precos && parecidos.every(c => c.km! > e.km) ? [AVISO_MAIS_KM] : []),
      ...(precos && passo >= 3 ? [AVISO_ALARGADO + (distancias.length ? '' : ORDEM_PARECIDOS)] : []),
      ...(e.operacao === 'comprar' && precos && e.preco !== null && e.preco < valores[0]! ? [AVISO_BARATO] : []),
    ],
  };
}
