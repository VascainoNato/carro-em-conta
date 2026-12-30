import { alternarSituacao, etiquetasPedidos, escreverPedidos, filtrosPedidosSchema, lerFiltrosPedidos, mostraNovos, noEndereco, PEDIDOS_SEM_FILTROS, tirarDosPedidos } from "./filtrosPedidos";

const ler = (t: string) => lerFiltrosPedidos(new URLSearchParams(t));
test("de início só as novas e em andamento, sem nada no endereço", () => {
  expect(ler("")).toEqual({}); expect(mostraNovos({})).toBe(true); expect(mostraNovos({ estado: "concluida" })).toBe(false); expect(escreverPedidos({})).toEqual(PEDIDOS_SEM_FILTROS); expect(etiquetasPedidos({})).toEqual([]);
});
test("combinam-se, vão para o endereço e voltam iguais", () => {
  const { data } = filtrosPedidosSchema.safeParse({ ...PEDIDOS_SEM_FILTROS, estado: "encerrada,enviada", operacao: "vender", distancia: "50", kmMax: "90.000", anoMin: "2015" });
  expect(data).toEqual({ estado: "enviada,encerrada", operacao: "vender", distancia: 50, kmMax: 90_000, anoMin: 2015 });
  const p = new URLSearchParams(Object.entries(noEndereco(data!)).filter(([, v]) => v !== null) as [string, string][]); expect(lerFiltrosPedidos(p)).toEqual(data); expect(escreverPedidos(data!).kmMax).toBe("90.000");
  expect(etiquetasPedidos(data!).map((e) => e.texto.replaceAll("\u00a0", " "))).toEqual(["Situação: Novas, Encerradas pelo cliente", "Quer vender", "Distância: até 50 km", "Ano do veículo: a partir de 2015", "Quilómetros: até 90.000 km"]);
  expect(tirarDosPedidos(data!, ["anoMin", "anoMax", "estado"])).toEqual({ operacao: "vender", distancia: 50, kmMax: 90_000 });
});
test("sem nenhuma situação ou com um intervalo ao contrário, diz onde", () => {
  const r = filtrosPedidosSchema.safeParse({ ...PEDIDOS_SEM_FILTROS, estado: alternarSituacao("enviada", "enviada"), anoMin: "2020", anoMax: "2015" });
  expect(r.error!.issues.map((i) => i.path[0])).toContain("estado"); expect(filtrosPedidosSchema.safeParse({ ...PEDIDOS_SEM_FILTROS, anoMin: "2020", anoMax: "2015" }).error!.issues[0].path).toEqual(["anoMax"]);
});
test("o que não serve no endereço não conta, e o resto fica", () => { expect(ler("estado=xpto&operacao=trocar&marca=Seat&anoMin=abc&distancia=51")).toEqual({ marca: "Seat" }); });
test("as situações ficam sempre pela mesma ordem", () => { expect(alternarSituacao("ignorada", "enviada")).toBe("enviada,ignorada"); expect(alternarSituacao("enviada,ignorada", "enviada")).toBe("ignorada"); });
