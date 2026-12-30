import { montarEvolucao, montarRelatorioViatura } from "./vistaViatura";
import type { RelatorioViatura } from "@/types/garagem.types";

const liso = <T,>(x: T): T => JSON.parse(JSON.stringify(x).replaceAll("\u00a0", " "));
const valores = [{ dia: "2026-10-01", mercado: 7500, anuncios: 20 }, { dia: "2026-11-01", mercado: null, anuncios: 2 }, { dia: "2026-12-10", mercado: 7000, anuncios: 18 }];
const DADOS = {
  viatura: { id: "v1", nome: "AA-00-BB", marca: "BMW", modelo: "serie 3 320d", ano: 2018, km: 90_000, combustivel: null, caixa: null, valores },
  avaliacao: { criterio: { anoMin: 2017, anoMax: 2019, kmMin: 60_000, kmMax: 120_000 }, parecidos: 9, precos: { baixo: 6500, mercado: 7000, alto: 7500, media: 7000 }, analise: null, intervalo: null, venda: { depoisDeNegociar: 6650, stand: { de: 5600, ate: 6000 } }, porModelo: [], faixas: [], porAno: [], porKm: [], veiculos: [], detalhe: null, avisos: [] },
  oferta: { modelo: "serie 3", zonas: [{ zona: "Porto", anuncios: 4, mediana: 7100 }, { zona: "Continente", anuncios: 0, mediana: null }] },
} as unknown as RelatorioViatura;

test("a evolução precisa de dois dias com preço e diz a mudança em números", () => {
  const e = liso(montarEvolucao(valores)!); expect(e.legenda).toMatch(/^De 01\/10\/2026 a 10\/12\/2026: desceu 500 €, de 7\.500 € para 7\.000 €\./); expect(e.linhas[0].pontos.map((p) => p.x)).toEqual([0, 100]); expect(e.eixoX.length).toBeLessThanOrEqual(6);
  expect(montarEvolucao(valores.slice(0, 2))).toBeNull(); expect(montarEvolucao([])).toBeNull();
});
test("o relatório tem a oferta e a evolução, sem o nome do veículo nem quanto se recebe ao vender", () => {
  const r = liso(montarRelatorioViatura(DADOS)); if (r.tipo !== "avaliacao") throw new Error("tipo");
  expect([r.selo, r.titulo, r.carro, r.vista.nota]).toEqual(["Garagem", "Relatório do veículo", "BMW Série 3 320d de 2018, 90.000 km", null]); expect(r.vista.venda).toEqual([]);
  expect(r.detalhe.quadros[0]).toMatchObject({ legenda: "Anúncios de BMW Série 3, com todas as versões e anos.", linhas: [{ celulas: ["Porto", "4", "7.100 €"] }, { celulas: ["Continente", "0", "Sem dados"] }] });
  expect(JSON.stringify(r)).not.toMatch(/AA-00-BB|aconselh|recomend|deve |compre/i);
  const sem = montarRelatorioViatura({ ...DADOS, viatura: { ...DADOS.viatura, valores: [] } }); expect(sem.tipo === "avaliacao" && [sem.detalhe.evolucao, sem.vista.nota?.startsWith("A evolução do preço aparece")]).toEqual([null, true]);
});
