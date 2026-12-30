import { linhasDaHistoria, montarLeitura } from "@/lib/vistaAnuncio";
import { montarPartilha, semContas, textoPartilha } from "@/lib/vistaPartilha";
import type { LeituraAnuncio } from "@/types/anuncioColado.types";
import type { Avaliacao, HistoriaAnuncio } from "@/types/avaliacao.types";
import type { PedidoPartilha } from "@/types/partilha.types";

const limpo = (s: unknown) => JSON.stringify(s).replace(/\u00a0/g, " ");
const H: HistoriaAnuncio = { fonte: "olx", aVenda: true, vistoEm: "2026-12-28", dias: 20, diasMinimo: true, precoInicial: 10000, preco: 9000, precos: [{ data: "2026-12-08", preco: 10000 }, { data: "2026-12-15", preco: 9500 }, { data: "2026-12-20", preco: 9000 }] };
const LINK = "https://www.olx.pt/d/anuncio/renault-clio-IDx1.html";
const pedido: PedidoPartilha = { tipo: "avaliacao", anuncio: LINK, contas: null, entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: null, caixa: null, preco: 9000, reparacao: 0 } };
const avaliacao = (x: Partial<Avaliacao> = {}): Avaliacao => ({
  parecidos: 16, criterio: { anoMin: 2017, anoMax: 2019, kmMin: 60000, kmMax: 110000 }, precos: { baixo: 9500, mercado: 10000, alto: 11000, media: 10100 },
  analise: { total: 9000, diferenca: -1000, maisBaratos: 0, codigo: "bom-preco", mensagem: "Abaixo do mercado" }, venda: null, faixas: [{ de: 8000, ate: 9500, anuncios: 1, aqui: true }, { de: 9500, ate: 11000, anuncios: 15, aqui: false }] as unknown as Avaliacao["faixas"], porAno: [], porKm: [], veiculos: [], avisos: [], anuncio: H,
  detalhe: { minimo: 9100, maximo: 13000, abaixo: { baixo: 4, mercado: 8, alto: 12 }, vizinhos: { criterio: { anoMin: 2017, anoMax: 2019, kmMin: 60000, kmMax: 110000 }, carros: 24 }, linha: [{ km: 60000, mediana: 10500, anuncios: 6 }, { km: 100000, mediana: 9000, anuncios: 5 }], pesos: null, combustiveis: [], caixas: [], distritos: [], proximos: [], concorrentes: null, base: { carros: 16, sites: 3, recolha: "2026-12-28", nivel: "media", explicacao: "Veículos suficientes." } },
  ...x,
});
function ver(a = avaliacao(), p = pedido) {
  const v = montarPartilha(p, { tipo: "avaliacao", avaliacao: a, simulacao: null });
  if (v.tipo !== "avaliacao") throw new Error("tipo errado");
  return v;
}

test("a história diz o preço, cada mudança e há quanto tempo está à venda", () => {
  const l = limpo(linhasDaHistoria(H));
  expect(l).toContain('"valor":"10.000 € (baixou 1.000 €)"'); expect(l).toContain("de 10.000 € para 9.500 €"); expect(l).toContain("há pelo menos 20 dias");
  expect(limpo(linhasDaHistoria({ ...H, dias: 0 }))).toContain("visto hoje pela primeira vez");
  // Um anúncio que saiu não quer dizer vendido.
  const saiu = limpo(linhasDaHistoria({ ...H, aVenda: false })); expect(saiu).toContain("Saiu do mercado"); expect(saiu).not.toMatch(/vendid/i);
});
test("antes de confirmar, diz se já temos o anúncio e se falta o modelo", () => {
  const carro = { marca: "Renault", modelo: "clio", ano: 2018, km: null, combustivel: null, caixa: null, preco: null }, r: LeituraAnuncio = { link: LINK, site: "olx.pt", encontrado: true, carro, historia: H };
  expect(montarLeitura(r).titulo).toContain("OLX"); expect(montarLeitura(r).linhas.length).toBeGreaterThan(2);
  expect(montarLeitura({ ...r, historia: null })).toMatchObject({ titulo: "Encontrámos este anúncio (olx.pt)", linhas: [] });
  expect(montarLeitura({ ...r, encontrado: false, historia: null }).titulo).toBe("Lemos os dados do anúncio");
  expect(montarLeitura({ ...r, encontrado: false, historia: null, carro: { ...carro, modelo: null } }).titulo).toBe("Não identificámos o modelo");
});
test("o anúncio fica marcado na régua, na estrada e na lista de preços, com o seu próprio tema", () => {
  const v = ver();
  expect([v.tema, v.titulo, v.vista.veredicto?.mensagem, v.vista.veredicto?.tom]).toEqual(["anuncio", "O preço deste anúncio", "Abaixo do mercado", "bom"]);
  expect(v.vista.resumo.regua?.carro).toMatchObject({ rotulo: "Este anúncio", x: 0 }); expect(v.detalhe.estrada?.carro?.rotulo).toContain("Este anúncio");
  expect(v.vista.precos.map((p) => p.rotulo)).toEqual(["Abaixo do mercado", "Preço de mercado", "Acima do mercado"]); expect(limpo(v.vista.precos[0].aqui)).toBe('"Este anúncio: 9.000 €"');
  expect(limpo(v.vista.graficos.precos)).toContain("o preço deste anúncio"); expect(v.vista.anuncio).toMatchObject({ url: LINK });
  // Uma compra normal não muda.
  const compra = ver(avaliacao(), { ...pedido, anuncio: undefined }); expect([compra.tema, compra.vista.anuncio, compra.vista.precos[0].rotulo]).toEqual(["comprar", null, "Bom preço"]);
});
test("sem veículos suficientes, diz porquê; um link estranho não se abre", () => {
  const v = ver(avaliacao({ precos: null, analise: null, detalhe: null, parecidos: 2, anuncio: null })).vista;
  expect([v.valor, v.veredicto, v.comparacao]).toEqual(["Não foi possível fazer a comparação, por falta de dados", null, "São precisos pelo menos 3 veículos semelhantes à venda, sem contar com este anúncio. Encontrámos 2."]);
  expect(ver(avaliacao(), { ...pedido, anuncio: "javascript:alert(1)" }).vista.anuncio?.url).toBeNull();
});
test("só tem factos, sem recomendações, e partilhar sem as contas não perde o anúncio", () => {
  expect(limpo([ver(), linhasDaHistoria(H)])).not.toMatch(/recomend|aconselh|sugerimos|\bdev(e|em|ia)\b|negoceie|\bcompre\b|vale a pena|aproveite|evite|você|bom preço/i);
  expect(semContas(pedido)).toMatchObject({ anuncio: LINK }); expect(textoPartilha(pedido)).toMatch(/^O preço de um anúncio: Renault Clio/);
});
