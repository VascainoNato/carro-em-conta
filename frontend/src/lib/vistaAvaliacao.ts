import { montarBarras } from "@/lib/escalas";
import { capitalizar, comAno, formatarEuros, formatarKm, formatarNumero, formatarValor, nomeFonte, nomeModelo, plural, textoKm, textoPrecos } from "@/lib/formatar";
import { TONS } from "@/lib/tons";
import { anuncios, ligacaoSegura, montarFaixas, pontosAno, pontosKm } from "@/lib/vistaMercado";
import { montarResumoMercado } from "@/lib/vistaRelatorio";
import { montarResposta } from "@/lib/vistaSimulacao";
import type { Avaliacao, CodigoPreco, EntradaAvaliacao, VistaAvaliacao } from "@/types/avaliacao.types";
import type { ContasConsulta } from "@/types/consulta.types";
import type { Simulacao } from "@/types/simulacao.types";

/** Nas consultas antigas, caber no orçamento vinha com o código do preço normal. */
const tomDoIntervalo = (codigo: CodigoPreco) => (codigo === "preco-normal" ? "bom" : TONS[codigo]);

/** O preço de mercado visto pelo intervalo que a pessoa indicou. */
function montarIntervalo(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao["veredicto"] {
  if (!a.intervalo || !a.precos) return null;
  const { codigo, mensagem, diferenca, dentro } = a.intervalo, mercado = `O preço de mercado é ${formatarEuros(a.precos.mercado)}`;
  const nome = e.operacao === "vender" ? "intervalo" : "orçamento", limites = textoPrecos(e.precoMin, e.precoMax);
  const face = diferenca === 0 ? `e cabe no ${nome} que indicou (${limites})` : `${formatarValor(Math.abs(diferenca))} ${diferenca < 0 ? "abaixo do mínimo" : "acima do máximo"} que indicou (${limites})`;
  return { tom: tomDoIntervalo(codigo), mensagem, explicacao: `${mercado}${diferenca === 0 ? " " : ", "}${face}. ${dentro || "Nenhum"} dos ${a.parecidos} carros comparados ${dentro > 1 ? "têm" : "tem"} o preço dentro do ${nome}.` };
}

function montarVeredicto(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao["veredicto"] {
  if (!a.analise) return montarIntervalo(e, a);
  const { diferenca, total, maisBaratos, codigo, mensagem } = a.analise;
  const conta = e.reparacao ? `Com as reparações, fica por ${formatarValor(total)}` : `${formatarValor(total)}`;
  const face = diferenca === 0 ? "igual ao preço de mercado" : `${formatarValor(Math.abs(diferenca))} ${diferenca > 0 ? "acima" : "abaixo"} do preço de mercado`;
  return { tom: TONS[codigo], mensagem, explicacao: `${conta}: ${face}. ${maisBaratos || "Nenhum"} dos ${formatarNumero(a.parecidos)} carros semelhantes ${maisBaratos > 1 ? "são mais baratos" : "é mais barato"}.` };
}

/** Um gráfico com uma só barra não compara nada: não aparece. */
function montarGraficos(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao["graficos"] {
  const doCarro = a.analise ? { nome: e.operacao === "vender" ? "o seu preço" : "o preço deste carro", valor: a.analise.total } : a.precos && { nome: "o preço de mercado", valor: a.precos.mercado };
  const { ano, km } = e, faixaKm = km === null ? undefined : a.porKm.find((f) => km >= f.de && (f.ate === null || km < f.ate));
  const temAno = a.porAno.some((x) => x.ano === ano), modelos = a.porModelo ?? [];
  return {
    modelos: modelos.length < 2 ? null : {
      titulo: "Preço por modelo", legenda: "Preço mediano de cada modelo, com os carros desta pesquisa. Só entram os que têm 3 ou mais à venda.",
      barras: montarBarras(modelos.map((m) => ({ id: m.modelo, rotulo: capitalizar(m.modelo), valor: m.mediana, detalhe: anuncios(m.anuncios) }))),
    },
    precos: montarFaixas(a.faixas, doCarro),
    anos: a.porAno.length < 2 ? null : {
      titulo: "Preço por ano", barras: montarBarras(pontosAno(a.porAno), ano === null ? undefined : String(ano)),
      legenda: `Preço mediano de cada ano, com qualquer quilometragem.${temAno ? ` Em destaque, ${ano}.` : ""}`,
    },
    km: a.porKm.length < 2 ? null : {
      titulo: "Preço por quilómetros", barras: montarBarras(pontosKm(a.porKm), faixaKm ? String(faixaKm.de) : km === null ? undefined : "nenhuma"),
      legenda: `${ano === null ? "Preço mediano, com carros dos anos pesquisados." : "Preço mediano de carros de anos próximos."}${faixaKm ? ` Em destaque, a faixa dos ${formatarKm(km!)}.` : ""}`,
    },
  };
}

export function montarAvaliacao(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao {
  const { criterio: c, precos: p } = a, vender = e.operacao === "vender";
  const nome = nomeModelo(e);
  // Uma pesquisa por intervalos, ou de todos os modelos, é de vários carros, e não de um.
  const geral = e.ano === null || e.km === null || e.modelo === null;
  const com = [comAno(nome, c), textoKm(c)].filter(Boolean).join(", ");
  // Só a comprar é que cada resposta corresponde a uma destas linhas.
  const marcado = precoMarcado(e, a, null, null), aqui = (codigo: string) => (marcado && a.analise?.codigo === codigo ? `${marcado.rotulo}: ${formatarValor(marcado.valor)}` : null);
  return {
    carro: [comAno(nome, e), textoKm(e)].filter(Boolean).join(", "),
    comparacao: `${geral ? `Comparámos ${plural(a.parecidos, "carro", "carros")}` : `Comparámos com ${plural(a.parecidos, "carro semelhante", "carros semelhantes")}`} à venda: ${com}.`,
    rotulo: `Preço de mercado para ${geral ? "estes carros" : "este carro"}`,
    valor: p ? formatarEuros(p.mercado) : "Sem carros suficientes para comparar",
    veredicto: montarVeredicto(e, a), pretendido: null,
    precos: p ? [
      { id: "baixo", rotulo: vender ? "Preço baixo" : "Bom preço", valor: vender ? formatarEuros(p.baixo) : `até ${formatarEuros(p.baixo)}`, detalhe: "Mais barato do que 3 em cada 4", tom: "bom", aqui: aqui("bom-preco") },
      { id: "mercado", rotulo: "Preço de mercado", valor: formatarEuros(p.mercado), detalhe: `Metade custa menos, metade custa mais. Média: ${formatarEuros(p.media)}`, tom: "atencao", aqui: aqui("preco-normal") },
      { id: "alto", rotulo: vender ? "Preço alto" : "Caro", valor: vender ? formatarEuros(p.alto) : `acima de ${formatarEuros(p.alto)}`, detalhe: "Mais caro do que 3 em cada 4", tom: "mau", aqui: aqui("caro") },
    ] : [],
    venda: a.venda ? [
      { rotulo: "Vender a um particular", valor: `cerca de ${formatarEuros(a.venda.depoisDeNegociar)}`, detalhe: "Considerando 5% de desconto na negociação." },
      { rotulo: "Vender a um stand", valor: `${formatarEuros(a.venda.stand.de)} a ${formatarEuros(a.venda.stand.ate)}`, detalhe: "Estimativa por regra prática: o stand paga menos porque ainda vai revender." },
    ] : [],
    ganho: null, nota: null, contas: [], lucro: null,
    graficos: montarGraficos(e, a),
    resumo: montarResumoMercado(e, a, precoMarcado(e, a, null, null)),
    tituloCarros: geral ? "Carros à venda nesta pesquisa" : "Os carros mais semelhantes à venda",
    carros: a.veiculos.map((x) => ({
      id: x.id, preco: formatarEuros(x.preco), descricao: `${x.ano} · ${formatarKm(x.km ?? 0)}`,
      detalhe: [e.modelo === null && x.modelo && capitalizar(x.modelo), x.versao, x.combustivel && capitalizar(x.combustivel), x.caixa && capitalizar(x.caixa)].filter(Boolean).join(" · "),
      fonte: nomeFonte(x.fonte), url: ligacaoSegura(x.url),
    })),
    avisos: a.avisos,
  };
}

/** O preço que se marca na régua e no gráfico dos carros: o que a pessoa escreveu ou, sem ele, o que as contas deram. */
export function precoMarcado(e: EntradaAvaliacao, a: Avaliacao, contas: Pick<ContasConsulta, "operacao" | "preco"> | null, s: Simulacao | null): { rotulo: string; valor: number } | null {
  if (!contas || !s) return a.analise && { rotulo: e.operacao === "vender" ? "O seu preço" : e.reparacao ? "Este carro, com reparações" : "Este carro", valor: a.analise.total };
  if (contas.operacao === "comprar" && contas.preco) return { rotulo: "Preço pedido", valor: contas.preco };
  return s.valor > 0 ? { rotulo: s.rotulo, valor: s.valor } : null;
}

/** Para o lojista, a resposta principal é a conta do lucro, feita com o preço do mercado. */
export function montarLojista(e: EntradaAvaliacao, a: Avaliacao, contas: ContasConsulta & { mediana?: number | null }, s: Simulacao | null): VistaAvaliacao {
  const pretende = montarIntervalo(e, a);
  const vista = { ...montarAvaliacao(e, a), venda: [], pretendido: pretende && `${pretende.mensagem}. ${pretende.explicacao}` };
  const porComprar = e.operacao === "vender" && contas.operacao === "comprar";
  if (!s) return { ...vista, veredicto: null };
  const r = montarResposta(s), mercado = a.precos ? `O preço de mercado é ${formatarEuros(a.precos.mercado)}.` : "";
  const explicacao = contas.operacao === "comprar" && contas.preco ? `Preço pedido: ${formatarValor(contas.preco)}. ${mercado}` : mercado;
  return {
    ...vista, resumo: montarResumoMercado(e, a, precoMarcado(e, a, contas, s), s), rotulo: r.rotulo, valor: r.valor, nota: contas.mediana ? `Cálculo feito com um preço de mercado indicado por si: ${formatarEuros(contas.mediana)}.` : porComprar && a.precos ? `Considerámos que o anuncia por ${formatarEuros(a.precos.mercado)}, o preço de mercado, e que baixa um pouco ao negociar.` : null,
    ganho: r.ganho, contas: r.contas, lucro: r.lucro, avisos: [...a.avisos, ...r.avisos],
    veredicto: r.veredicto && { ...r.veredicto, explicacao },
    graficos: { ...vista.graficos, precos: montarFaixas(a.faixas, s.valor > 0 ? { nome: "o valor calculado", valor: s.valor } : null) },
  };
}
