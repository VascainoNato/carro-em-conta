import { comecarPelo } from "./useAvaliacao";
import type { MarcaCatalogo } from "@/types/avaliacao.types";
import type { Consulta } from "@/types/consulta.types";
import type { Evolucao, Mercado } from "@/types/mercado.types";
import { escolherCarro, escolherModelos, montarAnos, montarModelo, primeiroCarro } from "./usePanorama";

const m = (modelo: string, anuncios: number) => ({ modelo, anuncios, grupo: null, versao: null });
const CATALOGO: MarcaCatalogo[] = [{ marca: "Renault", modelos: [m("clio", 90), m("megane", 50)] }, { marca: "Fiat", modelos: [m("500", 70), m("panda", 5)] }];
const consulta = (marca: string, modelo: string) => ({ entrada: { marca, modelo } }) as Consulta;
const limpo = (s: string) => s.replace(/\u00a0/g, " ");

test("primeiro os consultados, sem repetir, e depois os que têm mais anúncios", () => {
  const nomes = (c: Consulta[]) => escolherModelos(CATALOGO, c).map((x) => x.modelo);
  expect(nomes([])).toEqual(["clio", "500", "megane", "panda"]);
  expect(nomes([consulta("Fiat", "panda"), consulta("Renault", "megane"), consulta("Fiat", "panda"), consulta("Seat", "saiu do catálogo")])).toEqual(["panda", "megane", "clio", "500"]);
});

const MERCADO: Mercado = {
  resumo: { anuncios: 2237, mediana: 11900, de: 7450, ate: 15000, baixaram: 0, percentagemBaixaram: 0, saidasDoMercado: 0, diasAteSair: null, faixas: [] },
  meta: { qualidade: "suficiente", ultimaRecolha: "2026-12-26", todosOsAnos: true },
};
const ano = (a: number, anuncios = 10) => ({ ano: a, mediana: a, anuncios });
const EVOLUCAO: Evolucao = { porDia: null, porAno: [...[2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024].map((a) => ano(a)), ano(2025, 2)], porKm: [{ de: 0, ate: 50000, mediana: 17000, anuncios: 40 }] };

test("mostra os últimos anos com carros suficientes e tira os gráficos de uma só barra", () => {
  const v = montarModelo({ marca: "Renault", modelo: "clio" }, MERCADO, EVOLUCAO);
  expect([v.nome, ...v.dados.map((d) => limpo(d.valor))]).toEqual(["Renault Clio", "11.900 €", "7.450 € a 15.000 €", "2.237"]);
  expect(v.anos?.barras.map((b) => b.id)).toEqual(["2018", "2019", "2020", "2021", "2022", "2023", "2024"]);
  expect([v.km, v.aviso]).toEqual([null, null]);
});
test("com poucos carros avisa, e sem nenhum não inventa preço", () => {
  const v = montarModelo({ marca: "Fiat", modelo: "panda" }, { resumo: { ...MERCADO.resumo, anuncios: 0, mediana: null, de: null, ate: null }, meta: { ...MERCADO.meta, qualidade: "sem-dados" } }, { porDia: null, porAno: [], porKm: [] });
  expect([v.dados[0].valor, v.dados[1].valor, v.anos, v.aviso !== null]).toEqual(["Sem dados", "Sem dados", null, true]);
});

const COM_VERSOES: MarcaCatalogo[] = [...CATALOGO, { marca: "BMW", modelos: [{ modelo: "serie 1", anuncios: 200, grupo: "Série 1", versao: "Todas", parte: false }, { modelo: "serie 1 116d", anuncios: 120, grupo: "Série 1", versao: "116d", parte: true }] }];
test("escolher o carro mantém o ano, e a versão começa em todas", () => {
  const v = escolherCarro(primeiroCarro(COM_VERSOES, [{ entrada: { marca: "Renault", modelo: "clio", ano: 2020 } } as Consulta]), "marca", "BMW", COM_VERSOES);
  expect([v.marca, v.grupo, v.modelo, v.ano]).toEqual(["BMW", "Série 1", "serie 1", "2020"]);
  expect(escolherCarro(v, "modelo", "serie 1 116d", COM_VERSOES).modelo).toBe("serie 1 116d");
  expect(escolherCarro(v, "marca", "Renault", COM_VERSOES)).toMatchObject({ grupo: "", modelo: "", ano: "2020" });
  expect(escolherModelos(COM_VERSOES, []).map((m) => m.modelo)).not.toContain("serie 1 116d");
});
test("o ano escolhido fica em destaque e está sempre na lista", () => {
  const v = montarModelo({ marca: "Renault", modelo: "clio", ano: 2019 }, MERCADO, EVOLUCAO);
  expect([v.nome, v.anos?.barras.length, v.anos?.barras.filter((b) => b.destaque).map((b) => b.id)]).toEqual(["Renault Clio de 2019", 7, ["2019"]]);
  expect(montarAnos("2030", EVOLUCAO.porAno, false).opcoes.slice(0, 3).map((o) => o.rotulo)).toEqual(["Todos os anos", "2030 · sem anúncios", "2025 · 2 anúncios"]);
});
test("o formulário recebe do painel o ano e a versão", () => {
  expect(comecarPelo({ marca: "BMW", modelo: "serie 1 116d", ano: "2020" }, COM_VERSOES)).toMatchObject({ grupo: "Série 1", modelo: "serie 1 116d", ano: "2020" });
  expect(comecarPelo({ marca: "Renault", modelo: "Clio", ano: "20x0" }, COM_VERSOES)).toMatchObject({ modelo: "clio", ano: "" });
});
