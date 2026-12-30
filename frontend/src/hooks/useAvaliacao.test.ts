import type { Avaliacao } from "@/types/avaliacao.types";
import { aplicarEscolha, comecarPelo, comPedido, lerFormulario, montarEscolhas, montarResumo, valoresDe } from "./useAvaliacao";
import { PERCURSOS, semLucro } from "@/lib/percurso";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";

const limpo = (s?: string) => s?.replace(/\u00a0/g, " ");
const v = { marca: "Mini", grupo: "Mini normal", modelo: "cooper", ano: "2009", km: "206.000", combustivel: "", caixa: "", preco: "", reparacao: "500", objetivo: "", objetivoEm: "euros" as const };
const a: Avaliacao = {
  parecidos: 16, criterio: { anoMin: 2008, anoMax: 2010, kmMin: 164800, kmMax: 247200 }, precos: { baixo: 5838, mercado: 6450, alto: 7068, media: 6500 }, analise: null,
  venda: { depoisDeNegociar: 6128, stand: { de: 3999, ate: 4515 } }, faixas: [{ de: 4000, ate: 6000, quantos: 5 }, { de: 6000, ate: 8000, quantos: 9 }, { de: 8000, ate: null, quantos: 2 }], porAno: [{ ano: 2008, mediana: 6250, anuncios: 16 }, { ano: 2009, mediana: 6900, anuncios: 6 }], porKm: [{ de: 200000, ate: null, mediana: 5000, anuncios: 6 }], veiculos: [], avisos: [],
};

test("o veículo do pedido entra mesmo que se mexa num campo antes de ele chegar", () => {
  const nada = { ...v, marca: "", grupo: "", modelo: "", ano: "", km: "", reparacao: "" };
  expect(comPedido({ ...nada, km: "90.000" }, v)).toEqual({ ...v, km: "90.000" });
  expect(comPedido({ ...nada, marca: "Renault", grupo: "Clio", modelo: "clio" }, v)).toEqual(v);
  // Depois de entrar, vale o que a pessoa escreve, até quando apaga.
  expect(comPedido({ ...v, km: "" }, v).km).toBe("");
});
test("vender não exige preço, comprar exige", () => {
  expect(lerFormulario("vender", "particular", v).pedido?.entrada).toEqual({ operacao: "vender", marca: "Mini", modelo: "cooper", ano: 2009, km: 206000, combustivel: null, caixa: null, preco: null, reparacao: 0 });
  expect(lerFormulario("comprar", "particular", v)).toEqual({ erros: { preco: "Indique o preço pedido." } });
  expect(lerFormulario("comprar", "particular", { ...v, preco: "7000" }).pedido?.entrada).toMatchObject({ preco: 7000, reparacao: 500 });
  expect(Object.keys(lerFormulario("vender", "particular", { ...v, marca: "", grupo: "", modelo: "", ano: "20", km: "" }).erros)).toEqual(["marca", "ano"]);
  expect(lerFormulario("vender", "particular", { ...v, km: "" }).pedido?.entrada.km).toBeNull();
});
test("ao vender mostra o preço, com que se comparou e quanto pode receber", () => {
  const r = montarAvaliacao(lerFormulario("vender", "particular", v).pedido!.entrada, a);
  expect(limpo(r.valor)).toBe("6.450 €");
  expect(limpo(r.comparacao)).toBe("Comparámos com 16 veículos semelhantes à venda: Mini Cooper de 2008 a 2010, entre 164.800 e 247.200 km.");
  expect(r.venda).toHaveLength(2);
  expect(r.veredicto).toBeNull();
});
test("ao comprar explica o veredicto, com as reparações", () => {
  const e = lerFormulario("comprar", "particular", { ...v, preco: "7000" }).pedido!.entrada;
  const r = montarAvaliacao(e, { ...a, venda: null, analise: { total: 7500, diferenca: 1050, codigo: "caro", mensagem: "Caro", maisBaratos: 14 } });
  expect(r.veredicto?.tom).toBe("mau");
  expect(limpo(r.veredicto?.explicacao)).toBe("Com as reparações, fica por 7.500 €: 1.050 € acima do preço de mercado. 14 dos 16 veículos semelhantes são mais baratos.");
  expect(limpo(r.graficos.precos?.legenda)).toBe("Em destaque, onde fica o preço deste veículo: 7.500 €.");
  expect(r.graficos.precos?.barras.map((b) => b.destaque)).toEqual([false, true, false]);
  expect(r.graficos.anos?.barras.find((b) => b.destaque)?.rotulo).toBe("2009");
  expect(r.graficos.km).toBeNull();
});
test("sem preço, não mostra valores inventados", () => {
  const r = montarAvaliacao(lerFormulario("vender", "particular", v).pedido!.entrada, { ...a, parecidos: 1, precos: null, venda: null, faixas: [], porAno: [], porKm: [] });
  expect([r.valor, r.precos, r.venda, r.graficos.precos]).toEqual(["Sem veículos suficientes para comparar", [], [], null]);
});
test("escolhe-se primeiro o modelo e depois a versão", () => {
  const catalogo = [{ marca: "Mini", modelos: [{ modelo: "cooper", anuncios: 3, grupo: "Mini normal", versao: "Cooper" }, { modelo: "coupe cooper", anuncios: 1, grupo: "Coupé", versao: "Cooper" }] },
    { marca: "Renault", modelos: [{ modelo: "clio", anuncios: 9, grupo: null, versao: null }] }];
  const rotulos = (x: typeof v) => montarEscolhas(x, catalogo, {}).map((c) => c.opcoes.slice(1).map((o) => o.rotulo));
  expect(rotulos(v)).toEqual([["Mini", "Renault"], ["Mini normal", "Coupé"], ["Cooper · 3 anúncios"]]);
  const outro = aplicarEscolha(v, "grupo", "Coupé", catalogo);
  expect(outro.modelo).toBe("");
  expect(lerFormulario("vender", "particular", outro).erros).toEqual({ modelo: "Escolha a versão." });
  const clio = aplicarEscolha(aplicarEscolha(v, "marca", "Renault", catalogo), "grupo", "Clio", catalogo);
  expect([clio.modelo, montarEscolhas(clio, catalogo, {}).length]).toEqual(["clio", 2]);
});

test("o lojista diz quanto quer ganhar e, ao vender, quanto pagou", () => {
  expect(Object.keys(lerFormulario("comprar", "lojista", v).erros)).toEqual(["objetivo"]);
  expect(Object.keys(lerFormulario("vender", "lojista", v, true, "comprado").erros).sort()).toEqual(["objetivo", "preco"]);
  const { pedido } = lerFormulario("comprar", "lojista", { ...v, objetivo: "1000", preco: "4000" }, false);
  expect(pedido?.entrada).toMatchObject({ preco: null, reparacao: 0 });
  expect(pedido?.contas).toEqual({ operacao: "comprar", objetivo: 1000, reparacao: 500, preco: 4000, iva: false });
});
test("o lucro começa na percentagem da compra ou da venda, conforme a página, e pode mudar", () => {
  const novo = { ...v, objetivo: "10", objetivoEm: null, preco: "5000" };
  expect(lerFormulario("comprar", "lojista", novo).pedido?.contas).toMatchObject({ objetivo: 10, objetivoEm: "percentagem" });
  for (const situacao of ["por-comprar", "comprado"] as const) expect(lerFormulario("vender", "lojista", novo, true, situacao).pedido?.contas).toMatchObject({ objetivo: 10, objetivoEm: "percentagem-venda" });
  expect(lerFormulario("vender", "lojista", { ...novo, objetivo: "81" }).erros).toEqual({ objetivo: "A percentagem não pode passar de 80%." });
  // Entre percentagens o número fica. De percentagem para euros, não.
  expect(aplicarEscolha(novo, "objetivoEm", "percentagem", [], "vender")).toMatchObject({ objetivo: "10", objetivoEm: "percentagem" });
  expect(aplicarEscolha(novo, "objetivoEm", "euros", [], "vender")).toMatchObject({ objetivo: "", objetivoEm: "euros" });
  const em = { ...v, objetivoEm: "percentagem" as const, objetivo: "12,5" };
  expect(lerFormulario("comprar", "lojista", em).pedido?.contas).toMatchObject({ objetivo: 12.5, objetivoEm: "percentagem" });
  expect(lerFormulario("comprar", "lojista", { ...em, objetivo: "101" }).erros).toEqual({ objetivo: "A percentagem não pode passar de 100%." });
  expect(aplicarEscolha(em, "objetivoEm", "euros", [])).toMatchObject({ objetivo: "", objetivoEm: "euros" });
});
test("abrir uma consulta repõe a unidade, e as antigas são em euros", () => {
  const entrada = { operacao: "comprar" as const, marca: "Mini", modelo: "cooper", ano: 2009, km: 1000, combustivel: null, caixa: null, preco: null, reparacao: 0 }, contas = { operacao: "comprar" as const, objetivo: 20, reparacao: 0, preco: null, iva: true };
  expect(valoresDe({ entrada, contas }, [])).toMatchObject({ objetivo: "20,00", objetivoEm: "euros" });
  expect(valoresDe({ entrada, contas: { ...contas, objetivoEm: "percentagem" } }, [])).toMatchObject({ objetivo: "20", objetivoEm: "percentagem" });
});
test("para o lojista, a resposta é a conta do lucro", () => {
  const { entrada, contas } = lerFormulario("comprar", "lojista", { ...v, objetivo: "1000", preco: "4000" }).pedido!;
  const s = { valor: 4283, rotulo: "Preço máximo a pagar", ganho: { rotulo: "Lucro ao preço pedido", valor: 1230 }, veredicto: { codigo: "compensa" as const, mensagem: "Compensa" }, contas: [{ rotulo: "Preço máximo a pagar", valor: 4283, tipo: "resultado" as const }], vendaAStand: null, avisos: ["IVA"] };
  const r = montarLojista(entrada, a, contas!, s);
  expect([r.rotulo, limpo(r.valor), limpo(r.ganho?.valor), r.venda, r.contas.length, r.avisos]).toEqual(["Preço máximo a pagar", "4.283 €", "1.230 €", [], 1, ["IVA"]]);
  expect(limpo(r.veredicto?.explicacao)).toBe("Preço pedido: 4.000 €. O preço de mercado é 6.450 €.");
  expect(montarLojista(entrada, { ...a, precos: null }, contas!, null).valor).toBe("Sem veículos suficientes para comparar");
});
test("o resumo mostra o que já foi escolhido e o que falta", () => {
  const catalogo = [{ marca: "Mini", modelos: [{ modelo: "cooper", anuncios: 3, grupo: "Mini normal", versao: "Cooper" }] }];
  expect(montarResumo({ ...v, km: "" }, catalogo).map((l) => l.valor)).toEqual(["Mini normal", "Cooper", "2009", null]);
});
test("ao vender, o lojista que ainda não comprou recebe o máximo a pagar", () => {
  const valores = { ...v, objetivo: "1000" };
  const { entrada, contas } = lerFormulario("vender", "lojista", valores).pedido!;
  expect([entrada.operacao, contas?.operacao, contas?.preco]).toEqual(["vender", "comprar", null]);
  expect(lerFormulario("vender", "lojista", { ...valores, preco: "4000" }, true, "comprado").pedido?.contas).toMatchObject({ operacao: "vender", preco: 4000 });
  const s = { valor: 4283, rotulo: "Preço máximo a pagar", ganho: null, veredicto: null, contas: [], vendaAStand: null, avisos: [] };
  const r = montarLojista(entrada, a, contas!, s);
  expect([r.rotulo, r.precos[0].rotulo]).toEqual(["Preço máximo a pagar", "Preço baixo"]);
  expect(limpo(r.nota!)).toMatch(/^Considerámos que o anuncia por 6.450 €/);
  expect(montarLojista(entrada, a, { ...contas!, operacao: "vender" }, s).nota).toBeNull();
});
test("a marca da página inicial chega escolhida, e o modelo também se for o único", () => {
  const m = (modelo: string) => ({ modelo, anuncios: 1, grupo: null, versao: null });
  const catalogo = [{ marca: "Opel", modelos: [m("corsa")] }, { marca: "Renault", modelos: [m("clio"), m("megane")] }];
  expect(comecarPelo({ marca: "Opel" }, catalogo)).toMatchObject({ marca: "Opel", grupo: "Corsa", modelo: "corsa" });
  expect(comecarPelo({ marca: "Renault" }, catalogo)).toMatchObject({ marca: "Renault", grupo: "", modelo: "" });
  expect(comecarPelo({ marca: "Renault", modelo: "Megane" }, catalogo)).toMatchObject({ grupo: "Megane", modelo: "megane" });
  expect(comecarPelo({ marca: "Renault", modelo: "Inventado" }, catalogo)).toMatchObject({ marca: "Renault", grupo: "", modelo: "" });
  expect(comecarPelo({ marca: "Inventada" }, catalogo).marca).toBe("");
});
test("o profissional que compra para si pede só o preço, sem contas de lucro", () => {
  expect([semLucro("comprar", "lojista", false), semLucro("comprar", "lojista", true), semLucro("vender", "lojista", false), semLucro("comprar", "particular", false)]).toEqual([true, false, false, false]);
  expect(PERCURSOS["lojista-comprar-proprio"]).toEqual({ ...PERCURSOS["particular-comprar"], nome: "Comprar, para uso próprio" });
  expect(JSON.stringify(PERCURSOS["lojista-comprar-proprio"])).not.toMatch(/lucro|ganhar|IVA/i);
});
