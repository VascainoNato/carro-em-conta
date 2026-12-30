import { anosLargos, perguntaIntervalo } from "@/lib/intervalo";
import { detalheFiltro, nomeModelo, textoAno, textoKm } from "@/lib/formatar";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";
import { montarComparacao } from "@/lib/vistaComparacao";
import { semContas, textoPartilha } from "@/lib/vistaPartilha";
import type { Avaliacao, EntradaAvaliacao } from "@/types/avaliacao.types";
import type { ConsultaAvaliacao } from "@/types/consulta.types";
import type { ModeloComparado } from "@/types/mercado.types";
import { aplicarEscolha, gruposDoCarro, lerFormulario, montarEscolhas, montarResumo, preencherCom, semErrosDe, VAZIO, valoresDe } from "./useAvaliacao";
import { lerModelos } from "./useComparacao";
import { montarConsulta } from "./useConsultas";

const limpo = (s?: string | null) => s?.replace(/\u00a0/g, " ");
const catalogo = [{ marca: "BMW", modelos: [{ modelo: "serie 3", anuncios: 9, grupo: "Série 3", versao: "Todas as versões" }, { modelo: "x1", anuncios: 3, grupo: null, versao: null }] }];
const aberto = { ...VAZIO, marca: "BMW", grupo: "*", modelo: "*", anoEm: "intervalo", anoMin: "2018", anoMax: "2021", kmEm: "intervalo", kmMin: "", kmMax: "100.000" };
const entrada: EntradaAvaliacao = { operacao: "vender", marca: "BMW", modelo: null, ano: null, anoMin: 2018, anoMax: 2021, km: null, kmMax: 100000, combustivel: null, caixa: null, preco: null, reparacao: 0 };
const a: Avaliacao = {
  parecidos: 40, criterio: { anoMin: 2018, anoMax: 2021, kmMin: null, kmMax: 100000 }, precos: { baixo: 9000, mercado: 10000, alto: 11000, media: 10000 }, analise: null, venda: null, faixas: [], porAno: [2018, 2019].map((ano) => ({ ano, mediana: 1, anuncios: 5 })), porKm: [],
  porModelo: [{ modelo: "x1", mediana: 9500, anuncios: 5 }, { modelo: "serie 3", mediana: 12000, anuncios: 9 }],
  veiculos: [{ id: "1", modelo: "serie 3", versao: "320d", ano: 2019, km: 1000, combustivel: "diesel", caixa: null, preco: 9000, baixou: 0, diasAnunciado: 1, diasMinimo: false, fonte: "olx", url: "https://x.pt" }], avisos: [],
};

test("o pedido leva o intervalo, e só os lados que se escreveram", () => {
  expect(lerFormulario("vender", "particular", aberto)).toEqual({ erros: {}, pedido: { entrada, contas: null } });
  expect(lerFormulario("vender", "particular", { ...aberto, precoEm: "intervalo", precoMin: "9.000,00" }).pedido?.entrada).toEqual({ ...entrada, precoMin: 9000 });
  // Sem a caixa marcada, o que ficou escrito no intervalo não conta.
  expect(lerFormulario("vender", "particular", { ...aberto, anoEm: "", ano: "2019" }).pedido?.entrada).toEqual({ ...Object.fromEntries(Object.entries(entrada).filter(([c]) => !/^ano/.test(c))), ano: 2019 });
});
test("um intervalo precisa de um lado, e o fim não pode vir antes do princípio", () => {
  expect(lerFormulario("vender", "particular", { ...aberto, anoMin: "", anoMax: "", kmMin: "200.000" }).erros).toEqual({ anoMin: "Indique pelo menos um dos anos.", kmMax: "Tem de ser igual ou maior do que o primeiro." });
  expect(lerFormulario("vender", "particular", { ...aberto, anoMin: "20" }).erros).toEqual({ anoMin: "Indique o ano com 4 dígitos, por exemplo 2009." });
  expect(Object.keys(lerFormulario("comprar", "particular", { ...aberto, precoEm: "intervalo" }).erros)).toEqual(["precoMin"]);
  expect(lerFormulario("vender", "particular", { ...aberto, precoEm: "intervalo" }).erros).toEqual({});
  expect(Object.keys(semErrosDe("anoEm"))).toEqual(["ano", "anoMin", "anoMax"]); expect(Object.keys(semErrosDe("marca"))).toEqual(["marca"]);
});
test("no lojista, o que pagou é exato e o intervalo é o de venda", () => {
  const r = lerFormulario("vender", "lojista", { ...aberto, objetivo: "10", preco: "8000", precoEm: "intervalo", precoMin: "9000", precoMax: "12000" }, true, "comprado").pedido!;
  expect([r.contas?.preco, r.entrada.preco, r.entrada.precoMin, r.entrada.precoMax]).toEqual([8000, null, 9000, 12000]);
  expect(lerFormulario("comprar", "lojista", { ...aberto, objetivo: "10", precoEm: "intervalo", precoMin: "9000" }).pedido?.entrada.precoMin).toBeUndefined();
});
test("“Todos os modelos” é a primeira opção, e a versão deixa de se pedir", () => {
  expect(gruposDoCarro(aberto, catalogo, {})[0].campos.map((c) => ("opcoes" in c ? c.opcoes.map((o) => o.rotulo) : []))).toEqual([["Escolher", "BMW"], ["Escolher", "Todos os modelos", "Série 3", "X1"]]);
  expect(montarEscolhas(aberto, catalogo, {})[1].opcoes.map((o) => o.rotulo)).not.toContain("Todos os modelos");
  expect(aplicarEscolha(aplicarEscolha(VAZIO, "marca", "BMW", catalogo), "grupo", "*", catalogo)).toMatchObject({ grupo: "*", modelo: "*" });
  expect(montarResumo(aberto, catalogo).map((l) => limpo(l.valor))).toEqual(["BMW, todos os modelos", "2018 a 2021", "até 100.000 km"]);
});
test("reabrir uma consulta repõe os intervalos, e o mesmo pedido volta a sair", () => {
  const e = { ...entrada, precoMin: 9000, precoMax: 9500.5 }, v = valoresDe({ entrada: e, contas: null }, catalogo);
  expect(v).toMatchObject({ grupo: "*", ano: "", anoEm: "intervalo", kmMin: "", kmMax: "100.000", precoMax: "9.500,50" });
  expect(lerFormulario("vender", "particular", v).pedido?.entrada).toEqual(e);
  const f = { marca: "BMW", modelo: null, ano: null, anoMin: 2015, km: 80000, combustivel: null };
  expect(lerModelos([preencherCom(f, catalogo), { ...VAZIO, marca: "BMW", grupo: "X1", modelo: "x1" }]).filtros).toEqual([f, { marca: "BMW", modelo: "x1", ano: null, combustivel: null }]);
});
test("os textos do ano e dos quilómetros", () => {
  expect([textoAno({ ano: 2018 }), textoAno({ anoMin: 2018, anoMax: 2018 }), textoAno({ anoMin: 2018 }), textoAno({ anoMax: 2018 }), textoAno({})]).toEqual(["de 2018", "de 2018", "desde 2018", "até 2018", ""]);
  expect([textoKm({ km: 0 }), textoKm({ kmMin: 50000, kmMax: 100000 }), textoKm({ kmMin: 0 })].map(limpo)).toEqual(["0 km", "entre 50.000 e 100.000 km", "desde 0 km"]);
  expect([nomeModelo({ marca: "BMW", modelo: null }), limpo(detalheFiltro({ marca: "BMW", modelo: null, anoMin: 2018, anoMax: 2020, km: 80000 }))]).toEqual(["BMW (todos os modelos)", "2018 a 2020 · cerca de 80.000 km"]);
  expect(textoPartilha({ tipo: "avaliacao", entrada, contas: null })).toBe("O preço de mercado: BMW (todos os modelos) de 2018 a 2021");
});
test("só pergunta a partir de 8 anos", () => {
  expect(anosLargos({ anoMin: 2015, anoMax: 2021 }, 2026)).toBeNull(); expect(anosLargos({ anoMin: 2014, anoMax: 2021 }, 2026)).toBe("de 2014 a 2021 (8 anos)");
  expect([anosLargos({ anoMin: 2020 }, 2026), anosLargos({ anoMin: 2019 }, 2026), anosLargos({ anoMax: 2015 }, 2026), anosLargos({}, 2026)]).toEqual([null, "desde 2019", "até 2015", null]);
  expect(perguntaIntervalo([{ ...entrada, anoMin: 2008, anoMax: 2022 }], nomeModelo)).toMatch(/^Escolheu veículos de 2008 a 2022 \(15 anos\)\. Os preços podem variar muito/);
  expect(perguntaIntervalo([entrada, { marca: "Fiat", modelo: "500", anoMin: 2000, anoMax: 2010 }], nomeModelo)).toMatch(/^Escolheu Fiat 500 de 2000 a 2010 \(11 anos\)\. /);
  expect(perguntaIntervalo([entrada], nomeModelo)).toBeNull();
});
test("o resultado fala dos veículos da pesquisa e dá o preço de cada modelo", () => {
  const r = montarAvaliacao(entrada, a);
  expect(limpo(r.carro)).toBe("BMW (todos os modelos) de 2018 a 2021, até 100.000 km"); expect(limpo(r.comparacao)).toBe("Comparámos 40 veículos à venda: BMW (todos os modelos) de 2018 a 2021, até 100.000 km.");
  expect(r.graficos.modelos?.barras.map((b) => b.rotulo)).toEqual(["X1", "Série 3"]); expect(r.carros[0].detalhe).toBe("Série 3 · 320d · Diesel"); expect(r.graficos.anos?.barras).toHaveLength(2);
  expect(montarAvaliacao({ ...entrada, operacao: "comprar" }, a).rotulo).toBe("Preço de mercado para estes veículos");
  expect(montarAvaliacao(entrada, { ...a, porModelo: undefined }).graficos.modelos).toBeNull();
});
test("diz se o mercado está dentro do intervalo que a pessoa pretende", () => {
  const e = { ...entrada, precoMin: 12000 }, i = { codigo: "dificil" as const, mensagem: "O seu intervalo está acima do mercado", diferenca: -2000, dentro: 1 };
  const r = montarAvaliacao(e, { ...a, intervalo: i });
  expect([r.veredicto?.tom, limpo(r.veredicto?.explicacao)]).toEqual(["mau", "O preço de mercado é 10.000 €, 2.000 € abaixo do mínimo que indicou (desde 12.000 €). 1 dos 40 veículos comparados tem o preço dentro do intervalo."]);
  expect(limpo(montarAvaliacao({ ...entrada, operacao: "comprar", precoMax: 10500 }, { ...a, intervalo: { codigo: "preco-normal", mensagem: "Dentro do seu orçamento", diferenca: 0, dentro: 20 } }).veredicto?.explicacao)).toBe("O preço de mercado é 10.000 € e cabe no orçamento que indicou (até 10.500 €). 20 dos 40 veículos comparados têm o preço dentro do orçamento.");
  const contas = { operacao: "vender" as const, objetivo: 1, reparacao: 0, preco: 1, iva: true };
  const l = montarLojista(e, { ...a, intervalo: i }, contas, { valor: 9000, rotulo: "Preço a anunciar", ganho: null, veredicto: { codigo: "cabe-no-mercado", mensagem: "Adequado ao mercado" }, contas: [], vendaAStand: null, avisos: [] });
  expect([l.veredicto?.mensagem, l.pretendido?.startsWith("O seu intervalo está acima do mercado. ")]).toEqual(["Adequado ao mercado", true]);
  const s = semContas({ tipo: "avaliacao", entrada: e, contas: null }); expect(s.tipo === "avaliacao" && "precoMin" in s.entrada).toBe(false);
});
test("a comparação avisa do intervalo largo e de juntar modelos", () => {
  const m = (filtro: ModeloComparado["filtro"]): ModeloComparado => ({ filtro, resumo: { anuncios: 50, mediana: 9000, de: 1, ate: 2, baixaram: 0, percentagemBaixaram: 0, saidasDoMercado: 0, diasAteSair: null, faixas: [] }, meta: { qualidade: "suficiente", ultimaRecolha: null, todosOsAnos: false }, porAno: [], diferencaPorAno: null });
  const v = montarComparacao([m({ marca: "BMW", modelo: null, anoMin: 2000, anoMax: 2020 }), m({ marca: "BMW", modelo: "x1", ano: 2020 })]);
  expect(v.avisos).toHaveLength(2); expect(v.avisos[0]).toMatch(/^BMW \(todos os modelos\): pesquisou veículos de 2000 a 2020 \(21 anos\)\..*discrepâncias/);
});
test("na comparação, um intervalo em aberto mostra os anos mais recentes que entram na conta", () => {
  const porAno = Array.from({ length: 21 }, (_, i) => ({ ano: 2005 + i, mediana: 1000, anuncios: 9 }));
  const m = (filtro: Partial<ModeloComparado["filtro"]>): ModeloComparado => ({ filtro: { marca: "BMW", modelo: "x1", ...filtro }, resumo: { anuncios: 50, mediana: 9000, de: 1, ate: 2, baixaram: 0, percentagemBaixaram: 0, saidasDoMercado: 0, diasAteSair: null, faixas: [] }, meta: { qualidade: "suficiente", ultimaRecolha: null, todosOsAnos: false }, porAno, diferencaPorAno: null });
  const extremos = (f: Partial<ModeloComparado["filtro"]>) => { const b = montarComparacao([m(f), m({ modelo: "x3" })]).graficos[0].barras.map((x) => x.rotulo); return [b[0], b.at(-1)]; };
  expect(extremos({ anoMin: 2005 })).toEqual(["2025", "2018"]); expect(extremos({ anoMax: 2015 })).toEqual(["2015", "2008"]); expect(extremos({ anoMin: 2010, anoMax: 2012 })).toEqual(["2015", "2008"]);
});
test("no histórico, a consulta mostra os intervalos", () => {
  const c = { id: "1", numero: "TA", nome: null, feitaEm: "2026-01-01T10:00:00Z", partilhadaEm: null, tipo: "avaliacao", entrada: { ...entrada, precoMin: 9000, precoMax: 11000 }, contas: null, mercado: 10000, valor: null, veredicto: null } as ConsultaAvaliacao;
  const v = montarConsulta(c, new Date("2026-01-02")); expect([v.carro, limpo(v.detalhe)]).toEqual(["BMW (todos os modelos) de 2018 a 2021", "até 100.000 km · Pretende 9.000 € a 11.000 €"]);
});

test("quem não sabe o preço recebe só o de mercado, e a consulta reabre com a mesma escolha", () => {
  // O que ficou escrito nas outras opções não conta.
  const v = { ...aberto, precoEm: "nao-sei", preco: "7000", precoMin: "1", reparacao: "500" };
  for (const operacao of ["comprar", "vender"] as const) expect(lerFormulario(operacao, "particular", v)).toEqual({ erros: {}, pedido: { entrada: { ...entrada, operacao }, contas: null } });
  expect(valoresDe({ entrada: { ...entrada, operacao: "comprar" }, contas: null }, catalogo).precoEm).toBe("nao-sei");
  expect(valoresDe({ entrada: { ...entrada, preco: 7000 }, contas: null }, catalogo).precoEm).toBeUndefined();
  expect(valoresDe({ entrada: { ...entrada, precoMax: 7000 }, contas: null }, catalogo).precoEm).toBe("intervalo");
  // O orçamento não é um preço: as reparações não se somam a nada.
  expect(lerFormulario("comprar", "particular", { ...v, precoEm: "intervalo" }).pedido?.entrada.reparacao).toBe(0);
});
