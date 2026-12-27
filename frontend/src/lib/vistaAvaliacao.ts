import { montarBarras } from "@/lib/escalas";
import { capitalizar, formatarEuros, formatarKm, formatarNumero, formatarValor, nomeFonte, nomeModelo, plural } from "@/lib/formatar";
import { ligacaoSegura, montarFaixas, pontosAno, pontosKm } from "@/lib/vistaMercado";
import { montarResposta } from "@/lib/vistaSimulacao";
import type { Avaliacao, CodigoPreco, EntradaAvaliacao, VistaAvaliacao } from "@/types/avaliacao.types";
import type { ContasConsulta } from "@/types/consulta.types";
import type { Tom } from "@/types/ecra.types";
import type { Simulacao } from "@/types/simulacao.types";

export const TONS: Record<CodigoPreco, Tom> = { "bom-preco": "bom", "preco-normal": "bom", "cabe-no-mercado": "bom", apertado: "atencao", caro: "mau", dificil: "mau" };

function montarVeredicto(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao["veredicto"] {
  if (!a.analise) return null;
  const { diferenca, total, maisBaratos, codigo, mensagem } = a.analise;
  const conta = e.reparacao ? `Com as reparações, fica por ${formatarValor(total)}` : `${formatarValor(total)}`;
  const face = diferenca === 0 ? "igual ao preço de mercado" : `${formatarValor(Math.abs(diferenca))} ${diferenca > 0 ? "acima" : "abaixo"} do preço de mercado`;
  return { tom: TONS[codigo], mensagem, explicacao: `${conta}: ${face}. ${maisBaratos} dos ${a.parecidos} carros semelhantes são mais baratos.` };
}

/** Um gráfico com uma só barra não compara nada: não aparece. */
function montarGraficos(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao["graficos"] {
  const doCarro = a.analise ? { nome: e.operacao === "vender" ? "o seu preço" : "o preço deste carro", valor: a.analise.total } : a.precos && { nome: "o preço de mercado", valor: a.precos.mercado };
  const faixaKm = a.porKm.find((f) => e.km >= f.de && (f.ate === null || e.km < f.ate));
  const temAno = a.porAno.some((x) => x.ano === e.ano);
  return {
    precos: montarFaixas(a.faixas, doCarro),
    anos: a.porAno.length < 2 ? null : {
      titulo: "Preço por ano", barras: montarBarras(pontosAno(a.porAno), String(e.ano)),
      legenda: `Preço mediano de cada ano, com qualquer quilometragem.${temAno ? ` Em destaque, ${e.ano}.` : ""}`,
    },
    km: a.porKm.length < 2 ? null : {
      titulo: "Preço por quilómetros", barras: montarBarras(pontosKm(a.porKm), faixaKm ? String(faixaKm.de) : "nenhuma"),
      legenda: `Preço mediano de carros de anos próximos.${faixaKm ? ` Em destaque, a faixa dos ${formatarKm(e.km)}.` : ""}`,
    },
  };
}

export function montarAvaliacao(e: EntradaAvaliacao, a: Avaliacao): VistaAvaliacao {
  const { criterio: c, precos: p } = a, vender = e.operacao === "vender";
  const nome = nomeModelo(e);
  const anos = c.anoMin === c.anoMax ? `de ${c.anoMin}` : `de ${c.anoMin} a ${c.anoMax}`;
  return {
    carro: `${nome} de ${e.ano}, ${formatarKm(e.km)}`,
    comparacao: `Comparámos com ${plural(a.parecidos, "carro semelhante", "carros semelhantes")} à venda: ${nome} ${anos}, entre ${formatarNumero(c.kmMin)} e ${formatarKm(c.kmMax)}.`,
    rotulo: vender ? "Anuncie por cerca de" : "Preço normal para este carro",
    valor: p ? formatarEuros(p.mercado) : "Sem carros suficientes para comparar",
    veredicto: montarVeredicto(e, a),
    precos: p ? [
      { id: "baixo", rotulo: vender ? "Para vender mais depressa" : "Bom preço", valor: vender ? formatarEuros(p.baixo) : `até ${formatarEuros(p.baixo)}`, detalhe: "Mais barato do que 3 em cada 4", destaque: false },
      { id: "mercado", rotulo: "Preço de mercado", valor: formatarEuros(p.mercado), detalhe: `Metade custa menos, metade custa mais. Média: ${formatarEuros(p.media)}`, destaque: true },
      { id: "alto", rotulo: vender ? "Se puder esperar" : "Caro", valor: vender ? formatarEuros(p.alto) : `acima de ${formatarEuros(p.alto)}`, detalhe: "Mais caro do que 3 em cada 4", destaque: false },
    ] : [],
    venda: a.venda ? [
      { rotulo: "Vender a um particular", valor: `cerca de ${formatarEuros(a.venda.depoisDeNegociar)}`, detalhe: "Considerando 5% de desconto na negociação." },
      { rotulo: "Vender a um stand", valor: `${formatarEuros(a.venda.stand.de)} a ${formatarEuros(a.venda.stand.ate)}`, detalhe: "Estimativa por regra prática: o stand paga menos porque ainda vai revender." },
    ] : [],
    ganho: null, nota: null, contas: [], lucro: null,
    graficos: montarGraficos(e, a),
    carros: a.veiculos.map((x) => ({
      id: x.id, preco: formatarEuros(x.preco), descricao: `${x.ano} · ${formatarKm(x.km ?? 0)}`,
      detalhe: [x.versao, x.combustivel && capitalizar(x.combustivel), x.caixa && capitalizar(x.caixa)].filter(Boolean).join(" · "),
      fonte: nomeFonte(x.fonte), url: ligacaoSegura(x.url),
    })),
    avisos: a.avisos,
  };
}

/** Para o lojista, a resposta principal é a conta do lucro, feita com o preço do mercado. */
export function montarLojista(e: EntradaAvaliacao, a: Avaliacao, contas: ContasConsulta & { mediana?: number | null }, s: Simulacao | null): VistaAvaliacao {
  const vista = { ...montarAvaliacao(e, a), venda: [] };
  const porComprar = e.operacao === "vender" && contas.operacao === "comprar";
  if (!s) return vista;
  const r = montarResposta(s), mercado = a.precos ? `O preço de mercado é ${formatarEuros(a.precos.mercado)}.` : "";
  const explicacao = contas.operacao === "comprar" && contas.preco ? `Preço pedido: ${formatarValor(contas.preco)}. ${mercado}` : mercado;
  return {
    ...vista, rotulo: r.rotulo, valor: r.valor, nota: contas.mediana ? `Cálculo feito com um preço de mercado indicado por si: ${formatarEuros(contas.mediana)}.` : porComprar && a.precos ? `Considerámos que o anuncia por ${formatarEuros(a.precos.mercado)}, o preço de mercado, e que baixa um pouco ao negociar.` : null,
    ganho: r.ganho, contas: r.contas, lucro: r.lucro, avisos: [...a.avisos, ...r.avisos],
    veredicto: r.veredicto && { ...r.veredicto, explicacao },
    graficos: { ...vista.graficos, precos: montarFaixas(a.faixas, s.valor > 0 ? { nome: "o valor calculado", valor: s.valor } : null) },
  };
}
