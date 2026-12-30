import { marcasEixo, montarLinha } from "@/lib/escalas";
import { comParametros } from "@/lib/http";
import { formatarContas, formatarEuros, nomeFonte, nomeModelo } from "@/lib/formatar";
import { montarComparacao } from "@/lib/vistaComparacao";
import { montarFaixas } from "@/lib/vistaMercado";
import { montarResposta } from "@/lib/vistaSimulacao";
import type { ModeloComparado, Resumo, Veiculo } from "@/types/mercado.types";
import type { Simulacao } from "@/types/simulacao.types";
import { lerModelos } from "./useComparacao";
import { montarIndicadores, montarVeiculo } from "./useMercado";
import { VAZIO } from "./useAvaliacao";
import { montarCampos, montarEntrada } from "./useSimulador";

const semEspacos = (s: string) => s.replace(/\u00a0/g, " ");
const resumo: Resumo = { anuncios: 20, mediana: 12900, de: 12000, ate: 14000, baixaram: 5, percentagemBaixaram: 25, saidasDoMercado: 3, diasAteSair: null, faixas: [{ de: 10000, ate: 12000, quantos: 5 }, { de: 12000, ate: 14000, quantos: 10 }, { de: 14000, ate: null, quantos: 5 }] };
const meta = { qualidade: "suficiente", ultimaRecolha: "2026-12-25", todosOsAnos: false } as const;
const valores = { objetivo: "1.500", objetivoEm: "euros" as const, reparacao: "600", preco: "10200", desconto: "5" };

test("formatos em português", () => {
  expect(semEspacos(formatarEuros(-1345))).toBe("−1.345 €");
  expect(nomeModelo({ marca: "BMW", modelo: "serie 1" })).toBe("BMW Série 1");
  expect(nomeFonte("olx_mock")).toBe("OLX (simulado)");
  expect(comParametros("/x", { a: "é b", b: null, c: 0 })).toBe("/x?a=%C3%A9+b&c=0");
});
test("sem saídas suficientes mostra que está a recolher dados", () => {
  expect(montarIndicadores({ resumo, meta }).find((i) => i.id === "dias")?.valor).toBe("A recolher dados");
});
test("o gráfico de preços destaca a faixa do valor e explica-a", () => {
  const g = montarFaixas(resumo.faixas, { nome: "a mediana", valor: 12000 })!;
  expect(g.barras.map((b) => [semEspacos(b.rotulo), b.valor, b.largura, b.destaque])).toEqual([["10.000 a 12.000 €", "5 veículos", 50, false], ["12.000 a 14.000 €", "10 veículos", 100, true], ["14.000 € ou mais", "5 veículos", 50, false]]);
  expect(montarFaixas(resumo.faixas, { nome: "x", valor: 8000 })!.legenda).toMatch(/^Cada barra/);
  expect(montarFaixas([], null)).toBeNull();
});
test("cada cenário mostra só os seus campos", () => {
  expect(montarCampos("particular", "vender", valores).map((c) => c.id)).toEqual(["objetivo", "reparacao", "desconto"]);
  expect(montarCampos("particular", "comprar", valores).map((c) => c.id)).toEqual(["objetivo", "reparacao", "preco"]);
  expect(montarCampos("lojista", "comprar", valores, false).map((c) => c.id)).toEqual(["reparacao", "preco"]);
  expect(montarCampos("lojista", "vender", valores, false)).toEqual(montarCampos("lojista", "vender", valores));
});
test("comprar sem querer lucro: conta como particular, e o lucro que ficou escrito não entra", () => {
  const semNada = { ...valores, objetivo: "abc", desconto: "999" };
  expect(montarEntrada("lojista", "comprar", semNada, true, 12900, false)).toEqual({ entrada: { perfil: "particular", operacao: "comprar", mediana: 12900, objetivo: 0, reparacao: 600, preco: 10200, desconto: 0.05, iva: false } });
  expect(montarEntrada("particular", "comprar", { ...valores, objetivo: "" }, true, 12900)).toMatchObject({ entrada: { objetivo: 0 } });
  expect(montarEntrada("lojista", "comprar", { ...valores, objetivo: "" }, true, 12900)).toHaveProperty("falta");
});
test("monta o pedido ou diz o que falta", () => {
  expect(montarEntrada("lojista", "comprar", valores, true, 12900)).toEqual({ entrada: { perfil: "lojista", operacao: "comprar", mediana: 12900, objetivo: 1500, reparacao: 600, preco: 10200, desconto: 0.05, iva: true } });
  const em = { ...valores, objetivo: "15", objetivoEm: "percentagem" as const };
  expect(montarEntrada("lojista", "comprar", em, true, 12900)).toMatchObject({ entrada: { objetivo: 15, objetivoEm: "percentagem" } });
  expect(montarEntrada("lojista", "vender", { ...em, objetivoEm: null }, true, 12900)).toMatchObject({ entrada: { objetivo: 15, objetivoEm: "percentagem-venda" } });
  expect(montarEntrada("particular", "comprar", em, true, 12900)).not.toHaveProperty("entrada.objetivoEm");
  expect(montarEntrada("particular", "comprar", valores, true, 12900)).toMatchObject({ entrada: { iva: false } });
  expect(montarEntrada("lojista", "vender", { ...valores, preco: "" }, true, 12900)).toEqual({ falta: 'Preencha "Quanto pagou pelo veículo" para ver as contas.' });
  expect(montarEntrada("lojista", "comprar", valores, true, null)).toHaveProperty("falta");
});
test("um lucro negativo passa a prejuízo", () => {
  const s: Simulacao = { valor: -10, rotulo: "Preço máximo a pagar", ganho: { rotulo: "Lucro ao preço pedido", valor: -1345 }, veredicto: { codigo: "acima-do-limite", mensagem: "Acima do limite" }, contas: [], vendaAStand: null, avisos: [] };
  const v = montarResposta(s);
  expect([v.valor, v.ganho?.rotulo, semEspacos(v.ganho!.valor), v.veredicto?.tom]).toEqual(["Não é possível", "Prejuízo ao preço pedido", "1.345 €", "mau"]);
});
test("a tabela só aceita ligações http", () => {
  const v: Veiculo = { id: "1", versao: null, ano: 2020, km: 0, combustivel: "hibrido", caixa: null, preco: 9000, baixou: 500, diasAnunciado: 12, diasMinimo: true, fonte: "olx", url: "javascript:alert(1)" };
  expect(montarVeiculo(v)).toMatchObject({ url: null, dias: "Mais de 12", combustivel: "Híbrido", versao: "—" });
  expect(montarVeiculo({ ...v, url: "https://x.pt/a" }).url).toBe("https://x.pt/a");
});
test("eixo com marcas redondas e linha dentro dos limites", () => {
  expect(marcasEixo(10230, 11870)).toEqual([10000, 11000, 12000]);
  expect(marcasEixo(9000, 9000)).toContain(9000);
  const l = montarLinha([1, 2, 3].map((n) => ({ id: String(n), rotulo: String(n), valor: 9000 + n * 100, detalhe: "" })))!;
  expect(l.pontos.every((p) => p.y >= 0 && p.y <= 100)).toBe(true);
  expect(montarLinha([])).toBeNull();
});
test("a comparação usa a mesma escala em todos os gráficos", () => {
  const m = (modelo: string, mediana: number): ModeloComparado => ({ filtro: { marca: "X", modelo }, resumo, meta, porAno: [{ ano: 2020, mediana, anuncios: 9 }], diferencaPorAno: null });
  expect(montarComparacao([m("a", 20000), m("b", 10000)]).graficos.map((g) => g.barras[0].largura)).toEqual([100, 50]);
});
test("as contas mostram cêntimos em todas as linhas, ou em nenhuma", () => {
  expect(formatarContas([4500.5, 800]).map(semEspacos)).toEqual(["4.500,50 €", "800,00 €"]);
  expect(formatarContas([4500, 800]).map(semEspacos)).toEqual(["4.500 €", "800 €"]);
});
test("a comparação diz qual é o mais barato e por quanto, e esconde as linhas sem dados", () => {
  const m = (modelo: string, mediana: number | null, ano?: number): ModeloComparado => ({ filtro: { marca: "X", modelo, ano }, resumo: { ...resumo, mediana }, meta, porAno: [], diferencaPorAno: null });
  const v = montarComparacao([m("a", 20000, 2020), m("b", 17500)]);
  expect(semEspacos(v.frase!)).toBe("O X B é o mais barato: menos 2.500 € do que o X A.");
  expect(v.colunas.map((c) => [c.lugar?.mensagem, c.selos])).toEqual([["Mais caro", []], ["Mais barato", []]]);
  expect(v.linhas.map((l) => l.rotulo)).not.toContain("Tempo até sair do mercado");
  expect(v.avisos[0]).toMatch(/mesmo ano em todos/);
  expect(montarComparacao([m("a", 9000), m("b", 9000)]).frase).toBeNull();
  expect(montarComparacao([m("a", 9000), m("b", null)]).frase).toBeNull();
});
test("os gráficos da comparação mostram os mesmos anos, até 8", () => {
  const m = (modelo: string, anos: number[]): ModeloComparado => ({ filtro: { marca: "X", modelo }, resumo, meta, porAno: anos.map((ano) => ({ ano, mediana: 1000, anuncios: 1 })), diferencaPorAno: null });
  const [a, b] = montarComparacao([m("a", [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018]), m("b", [2018])]).graficos;
  expect(a.barras.map((x) => x.id)).toEqual(["2018", "2017", "2016", "2015", "2014", "2013", "2012", "2011"]);
  expect(b.barras.map((x) => x.id)).toEqual(a.barras.map((x) => x.id));
  expect([b.barras[1].valor, b.barras[1].largura]).toEqual(["Sem veículos", 0]);
});
test("só compara modelos completos e diferentes", () => {
  const clio = { ...VAZIO, marca: "Renault", grupo: "Clio", modelo: "clio", ano: "2020" };
  expect(lerModelos([clio, VAZIO]).erros).toEqual([{}, { marca: "Escolha a marca." }]);
  expect(lerModelos([clio, clio]).erros[1].ano).toMatch(/igual ao 1\.º/);
  expect(lerModelos([clio, { ...clio, ano: "20" }]).erros[1].ano).toMatch(/4 dígitos/);
  expect(lerModelos([clio, { ...clio, ano: "" }]).filtros).toEqual([{ marca: "Renault", modelo: "clio", ano: 2020, combustivel: null }, { marca: "Renault", modelo: "clio", ano: null, combustivel: null }]);
});
