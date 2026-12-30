import { factosDaComparacao } from "@/lib/vistaRelatorio";
import { montarComparacao } from "@/lib/vistaComparacao";
import { montarPartilha, semContas } from "@/lib/vistaPartilha";
import type { Avaliacao, DetalheAvaliacao, EntradaAvaliacao } from "@/types/avaliacao.types";
import type { ModeloComparado } from "@/types/mercado.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import type { Simulacao } from "@/types/simulacao.types";

const limpo = (s: unknown) => JSON.stringify(s).replace(/\u00a0/g, " ");
const grupo = (nome: string, mediana: number) => ({ nome, mediana, anuncios: 9 });
const carro = (id: string, preco: number) => ({ id, versao: "1.5 dci", ano: 2018, km: 80000, combustivel: "diesel", caixa: "manual", preco, baixou: 0, diasAnunciado: 3, diasMinimo: false, fonte: "olx", url: "https://x.pt/a" });
const detalhe: DetalheAvaliacao = {
  minimo: 7000, maximo: 13000, abaixo: { baixo: 4, mercado: 8, alto: 12 }, vizinhos: { criterio: { anoMin: 2017, anoMax: 2019, kmMin: 60000, kmMax: 110000 }, carros: 24 },
  linha: [{ km: 60000, mediana: 10500, anuncios: 6 }, { km: 80000, mediana: 10000, anuncios: 6 }, { km: 100000, mediana: 9000, anuncios: 5 }],
  pesos: { porAno: 800, por10Mil: 200, carros: 60 }, combustiveis: [grupo("diesel", 10000), grupo("gasolina", 9000)], caixas: [grupo("manual", 9000), grupo("automatica", 12000)], distritos: [grupo("Lisboa", 10500), grupo("Porto", 9500)],
  proximos: [{ marca: "Renault", modelo: "clio", ano: 2019, mediana: 9900, km: 70000, anuncios: 40 }], concorrentes: { quantos: 7, carros: [carro("1", 8500)] },
  base: { carros: 16, sites: 3, recolha: "2026-12-28", nivel: "media", explicacao: "Veículos suficientes para comparar, mas em menor número ou com preços mais dispersos." },
};
const entrada = (operacao: "comprar" | "vender"): EntradaAvaliacao => ({ operacao, marca: "Citroën", modelo: "c3", ano: 2018, km: 90000, combustivel: null, caixa: null, preco: null, reparacao: 0 });
const avaliacao = (d?: Partial<DetalheAvaliacao> | null): Avaliacao => ({
  parecidos: 16, criterio: detalhe.vizinhos.criterio, precos: { baixo: 8000, mercado: 9000, alto: 11000, media: 9100 }, analise: null, venda: null, faixas: [], porAno: [], porKm: [], veiculos: [], avisos: [],
  ...(d !== null && { detalhe: { ...detalhe, ...d } }),
});
const contas = (operacao: "comprar" | "vender") => ({ perfil: "lojista" as const, operacao, objetivo: 1234, reparacao: 0, preco: 6000, iva: true, mediana: null });
const simulacao: Simulacao = {
  valor: 7300, rotulo: "Preço máximo a pagar", ganho: { rotulo: "Lucro ao preço pedido", valor: 1500 }, veredicto: null, vendaAStand: null, avisos: [], lucro: { valor: 1234, doCusto: 15, daVenda: 12 },
  contas: [{ rotulo: "Mediana anunciada", valor: 9000, tipo: "parcela" }, { rotulo: "Lucro pretendido", valor: -1234, tipo: "parcela" }, { rotulo: "Reparações e despesas", valor: 0, tipo: "parcela" }, { rotulo: "Preço máximo a pagar", valor: 7766, tipo: "resultado" }],
  cenarios: { custo: 6000, comMaximo: false, vendas: [{ abaixo: 0, venda: 9000, lucro: 2400 }, { abaixo: 0.1, venda: 5500, lucro: -500 }], semLucro: 6100 },
};
const pedido = (operacao: "comprar" | "vender", comContas = false, x: object = {}) => ({ tipo: "avaliacao", entrada: entrada(operacao), contas: comContas ? contas(operacao) : null, ...x }) as PedidoPartilha;
function ver(p: PedidoPartilha, a = avaliacao(), s: Simulacao | null = null) {
  const v = montarPartilha(p, { tipo: "avaliacao", avaliacao: a, simulacao: s });
  if (v.tipo !== "avaliacao") throw new Error("tipo errado");
  return v;
}
const perfil = (km: number) => ({ km, pesos: { porAno: 500, por10Mil: 150, carros: 50 }, combustivel: null, caixa: null, distrito: null });
const modelo = (nome: string, km: number) => ({ filtro: { marca: "X", modelo: nome }, resumo: { mediana: 9000 }, meta: {}, porAno: [], diferencaPorAno: null, perfil: perfil(km), mesmoValor: { valor: 9500, ano: 2019, mediana: 9400 } }) as unknown as ModeloComparado;

test("os textos novos só têm factos, sem recomendações", () => {
  const textos = [ver(pedido("comprar")), ver(pedido("vender")), ver(pedido("comprar", true), undefined, simulacao), ver(pedido("vender", true), undefined, simulacao)].map((v) => [v.vista.resumo, v.detalhe]);
  const todos = limpo([textos, factosDaComparacao([modelo("a", 50000), modelo("b", 90000)], ["A", "B"])]);
  expect(todos).toMatch(/Os 16 veículos comparados custam entre 7\.000 € e 13\.000 €/);
  expect(todos).not.toMatch(/recomend|aconselh|sugerimos|\bdev(e|em|ia)\b|negoceie|\bcompre\b|\bvenda já|\banuncie\b|melhor (compra|negócio|opção)|vale a pena|aproveite|evite|você/i);
});
test("cada relatório tem a sua cor, e a calculadora também", () => {
  expect([ver(pedido("comprar")), ver(pedido("vender")), ver(pedido("comprar", true, { ferramenta: "calculadora" }), undefined, simulacao)].map((v) => v.tema)).toEqual(["comprar", "vender", "calculadora"]);
  expect(montarPartilha({ tipo: "comparacao", modelos: [] }, { tipo: "comparacao", modelos: [modelo("a", 1), modelo("b", 2)] }).tema).toBe("comparar");
});
test("a estrada passa por um ponto por grupo, à mesma distância, com os seus km por baixo", () => {
  const e = ver(pedido("comprar", true), undefined, simulacao).detalhe.estrada!;
  expect(e.pontos.map((p) => [p.x, limpo(p.valor)])).toEqual([[0, '"10.500 €"'], [50, '"10.000 €"'], [100, '"9.000 €"']]);
  expect(limpo(e.eixoX.map((m) => m.rotulo))).toBe('["60.000 km","80.000 km","100.000 km"]');
  // 90.000 km fica a meio do segundo troço, e o preço pedido dentro do gráfico.
  expect(e.carro).toMatchObject({ x: 75 }); expect(e.carro!.y).toBeGreaterThan(0);
  expect(e.legenda).toContain("de 5 a 6 veículos");
});
test("um veículo com mais ou menos km do que os outros fica na ponta da estrada", () => {
  const onde = (km: number) => ver({ ...pedido("comprar"), entrada: { ...entrada("comprar"), km } } as PedidoPartilha).detalhe.estrada!.carro!.x;
  expect([onde(10), onde(60000), onde(999000)]).toEqual([0, 0, 100]);
});
test("consultas antigas: sem detalhe não há blocos, e com um ponto por anúncio a estrada ainda se desenha", () => {
  const v = ver(pedido("comprar"), avaliacao(null));
  expect([v.vista.resumo, v.detalhe.estrada, v.detalhe.quadros, v.detalhe.grupos]).toEqual([{ conclusao: null, factos: [], regua: null, base: null }, null, [], []]);
  const pontos = (n: number) => ver(pedido("comprar"), avaliacao({ linha: undefined, pontos: Array.from({ length: n }, (_, i) => ({ km: 90000 - i * 1000, preco: 9000 + i })) })).detalhe.estrada;
  expect(pontos(5)).toMatchObject({ pontos: { length: 5 } }); expect(pontos(5)!.legenda).toContain("Cada ponto é um anúncio.");
  expect([pontos(13), pontos(1)]).toEqual([null, null]);
});
test("a régua marca o preço no quarto certo, e nas pontas quando fica de fora", () => {
  const onde = (preco: number) => ver({ ...pedido("comprar", true), contas: { ...contas("comprar"), preco } } as PedidoPartilha, undefined, simulacao).vista.resumo.regua!;
  expect([onde(8500).carro!.x, onde(9000).carro!.x, onde(6000).carro!.x, onde(20000).carro!.x]).toEqual([37.5, 50, 0, 100]);
  expect(onde(6000).legenda).toContain("abaixo de todos"); expect(onde(20000).legenda).toContain("acima de todos");
  expect(ver(pedido("comprar")).vista.resumo.regua!.carro).toBeNull();
});
test("o preço em que o lucro é zero, e um prejuízo dito como prejuízo", () => {
  const v = ver(pedido("comprar", true), undefined, simulacao);
  expect(limpo(v.vista.resumo.factos.slice(0, 2).map((f) => f.texto))).toBe('["O lucro é zero se o veículo for vendido por 6.100 €.","Com a venda 10% abaixo do preço de mercado, o prejuízo é de 500 €."]');
  expect(v.detalhe.cenarios!.linhas.map((l) => l.tom)).toEqual([undefined, "mau"]);
  // Uma parcela a zero não é um passo.
  expect(v.detalhe.cascata!.passos.map((p) => p.rotulo)).toEqual(["Preço de mercado", "Lucro pretendido", "Preço máximo a pagar"]);
});
test("em \"só o preço de mercado\" não saem contas, cenários nem o preço pedido", () => {
  const v = ver(semContas(pedido("comprar", true)));
  expect([v.detalhe.cascata, v.detalhe.cenarios, v.vista.contas]).toEqual([null, null, []]);
  expect(limpo(v)).not.toMatch(/1\.234|"6\.000 €|6\.100|Lucro|o lucro/);
});
test("a conclusão tem a cor do semáforo e diz onde fica o preço", () => {
  const analise = (codigo: "bom-preco" | "preco-normal" | "caro", total: number, mensagem: string) => ({ ...avaliacao(), analise: { total, diferenca: total - 9000, codigo, mensagem, maisBaratos: 3 } });
  const de = (a: Avaliacao, op: "comprar" | "vender" = "comprar") => ver(pedido(op), a).vista;
  expect(limpo(de(analise("caro", 12150, "Caro")).resumo.conclusao)).toBe('{"tom":"mau","titulo":"Caro","texto":"Este veículo custa 12.150 €, 35% acima do preço de mercado."}');
  expect([de(analise("bom-preco", 7000, "Bom preço")), de(analise("preco-normal", 9000, "Preço normal"))].map((v) => [v.veredicto?.tom, v.resumo.conclusao?.tom])).toEqual([["bom", "bom"], ["atencao", "atencao"]]);
  // Bom preço, preço de mercado e caro, sempre por esta ordem de luzes, e o carro na linha dele.
  const { precos } = de(analise("caro", 12150, "Caro"));
  expect(precos.map((p) => [p.tom, limpo(p.aqui)])).toEqual([["bom", "null"], ["atencao", "null"], ["mau", '"Este veículo: 12.150 €"']]);
  expect(de(avaliacao()).resumo.conclusao).toBeNull();
});
test("com contas, a conclusão compara o preço pedido com o máximo a pagar", () => {
  const s = { ...simulacao, veredicto: { codigo: "compensa" as const, mensagem: "Compensa" } };
  expect(limpo(ver(pedido("comprar", true), undefined, s).vista.resumo.conclusao)).toBe('{"tom":"bom","titulo":"Compensa","texto":"O preço pedido é de 6.000 €, 1.300 € abaixo do preço máximo a pagar."}');
  expect(ver(pedido("comprar", true), undefined, s).vista.resumo.factos.map((f) => f.tom).slice(0, 2)).toEqual([undefined, "mau"]);
});
test("na comparação, o mais barato é verde e o mais caro vermelho; com empate não há luzes", () => {
  const tons = (...precos: (number | null)[]) => montarComparacao(precos.map((mediana, i) => ({ ...modelo(`m${i}`, 1000 * i), resumo: { ...modelo("x", 1).resumo, mediana, anuncios: 5, de: null, diasAteSair: null }, meta: { qualidade: "suficiente" } }) as unknown as ModeloComparado)).colunas.map((c) => c.lugar?.tom ?? null);
  expect([tons(9, 7, 8), tons(5, 9), tons(5, 5), tons(5, null), tons(5, 9, null)]).toEqual([["mau", "bom", "atencao"], ["bom", "mau"], [null, null], [null, null], ["bom", "mau", null]]);
});
