import { CONCELHOS, ZONAS } from "./mapa";
import { caixaDoLugar, caixaInclinada, formasDoMapa, legendaDoMapa, LIMITES, maisUrgentes, pedidosNovos, pinsDoMapa, pontoDoPedido, REGIOES, textoDoPin, tomDosPedidos, lugarInicial } from "./mapa3d";
import { CORES_MAPA } from "./cores";
import lugares from "./mapa.lugares.json";
import type { MapaPedidos, PedidoCliente } from "@/types/pedido.types";

const p = (id: string, codigo: string, mais: Partial<PedidoCliente> = {}): PedidoCliente => ({ id, concelho: { codigo, nome: CONCELHOS[codigo].nome, zona: CONCELHOS[codigo].zona }, operacao: "vender", carro: { marca: "Renault", modelo: "clio", ano: 2018, anoMin: null, anoMax: null, km: null, kmMin: null, kmMax: null, combustivel: null, caixa: null }, prazo: null, criadaEm: "2026-12-28T10:00:00Z", estado: "enviada", grupo: "enviada", aberto: true, nome: "Ana", local: null, espera: { dias: 0, nivel: "recente" }, distancia: 5, ...mais });
const ha = (dias: number) => ({ espera: { dias, nivel: dias >= 5 ? "urgente" as const : dias >= 2 ? "atencao" as const : "recente" as const } });

test("há um lugar para cada concelho e distrito, dentro dos limites do mapa", () => {
  expect(Object.keys(lugares.concelhos).sort()).toEqual(Object.keys(CONCELHOS).sort()); expect(Object.keys(lugares.zonas).sort()).toEqual(Object.keys(ZONAS).sort());
  for (const [x, y, , o, s, l, n] of Object.values(lugares.concelhos)) { expect(x > o && x < l && y > s && y < n).toBe(true); expect(o > LIMITES[0] && s > LIMITES[1] && l < LIMITES[2] && n < LIMITES[3]).toBe(true); }
});
test("a câmara vai ao país, ao distrito ou ao concelho com os vizinhos", () => {
  const nada = { zona: null, concelho: null, perto: null }, l = lugares.concelhos["1312"], c = caixaDoLugar({ ...nada, zona: "Porto", concelho: "1312" });
  expect(caixaDoLugar(nada)).toEqual(REGIOES[0].caixa); expect(caixaDoLugar({ ...nada, zona: "Faro" })).toEqual(lugares.zonas.Faro.slice(3)); expect(c[0] < l[3] && c[3] > l[6]).toBe(true); expect(caixaDoLugar({ ...nada, zona: "Porto", perto: "1312" })).toEqual(c);
});
test("inclinado, a caixa encolhe só na altura, com o centro um pouco abaixo", () => {
  expect(caixaInclinada([0, 0, 10, 10], 0)).toEqual([0, 0, 10, 10]); const [o, s, l, n] = caixaInclinada([0, 0, 10, 10], 52); expect([o, l]).toEqual([0, 10]); expect(s).toBeGreaterThan(0); expect((s + n) / 2).toBeCloseTo(4.5);
});
test("os distritos que a loja atende têm uma cor mais viva; mais pedidos, mais altura", () => {
  const f = formasDoMapa({ concelhos: [{ codigo: "1312", pedidos: 1 }, { codigo: "1317", pedidos: 9 }], distritos: ["Porto"] }), de = (id: string) => f.concelhos.find((c) => c.id === id)!;
  expect(f.porZona.get("Porto")).toBe(10); expect(de("1317").nivel).toBeGreaterThan(de("1312").nivel); expect(de("0805")).toMatchObject({ cor: CORES_MAPA.fora, atende: false }); expect(de("1301").cor).toBe(CORES_MAPA.atende); expect(de("1317").cor).toBe(de("1312").cor); expect(f.distritos.filter((d) => d.atende).map((d) => d.id)).toEqual(["Porto"]);
});
test("sem morada, o ponto de um pedido é sempre o mesmo, dentro do concelho, e muda de pedido para pedido", () => {
  const l = lugares.concelhos["0907"], km = ([x, y]: number[]) => Math.hypot((x - l[0]) * 111.32 * Math.cos((l[1] * Math.PI) / 180), (y - l[1]) * 111.32), pontos = Array.from({ length: 50 }, (_, i) => pontoDoPedido(p(`pedido-${i}`, "0907"))!);
  expect(pontoDoPedido(p("pedido-3", "0907"))).toEqual(pontos[3]); for (const x of pontos) expect(km(x)).toBeLessThan(l[2]); expect(new Set(pontos.map(String)).size).toBeGreaterThan(40); expect(pontoDoPedido({ id: "a", concelho: { codigo: "9999", nome: "", zona: "" }, local: null })).toBeNull();
  expect(pontoDoPedido(p("a", "0907", { local: { ponto: [-7.27, 40.54], precisao: "porta" } }))).toEqual([-7.27, 40.54]);
});
test("de longe os pins juntam-se com o número certo, e de perto separam-se", () => {
  const dados = { concelhos: [{ codigo: "1312", pedidos: 1 }, { codigo: "1317", pedidos: 1 }, { codigo: "0805", pedidos: 1 }], pontos: [p("a", "1312"), p("b", "1317"), p("c", "0805")] }, longe = pinsDoMapa(dados, 6), perto = pinsDoMapa(dados, 11);
  expect(longe.map((x) => x.pedidos).sort()).toEqual([1, 2]); const junto = longe.find((x) => x.pedidos === 2)!; expect(junto).toMatchObject({ pedido: null, concelho: null, ids: ["a", "b"] }); expect(junto.caixa[2]).toBeGreaterThan(junto.caixa[0]); expect(perto.map((x) => x.pedido?.id).sort()).toEqual(["a", "b", "c"]);
});
test("um concelho com mais pedidos do que os que vêm um a um mostra o total", () => {
  expect(pinsDoMapa({ concelhos: [{ codigo: "1312", pedidos: 300 }], pontos: [p("a", "1312")] }, 12)).toMatchObject([{ pedidos: 300, pedido: null, concelho: "1312", ids: ["a"] }]);
});
test("só é novidade o que está à frente dos que já se viram", () => {
  const vistos = new Set(["b"]); expect(pedidosNovos([p("a", "1312"), p("b", "1312"), p("antigo", "1312")], vistos).map((x) => x.id)).toEqual(["a"]); expect(pedidosNovos([p("b", "1312")], vistos)).toEqual([]); expect(pedidosNovos([p("a", "1312")], new Set())).toHaveLength(1);
});
test("a cor vem do que espera há mais tempo; depois de aceite é azul, e os antigos são cinzentos", () => {
  expect(tomDosPedidos([p("a", "1312", ha(1)), p("b", "1312", ha(6)), p("c", "1312", ha(3))])).toEqual({ tom: "urgente", dias: 6 }); const aceite = p("d", "1312", { grupo: "tratar", espera: null }), antigo = p("e", "1312", { grupo: "encerrada", espera: null });
  expect(tomDosPedidos([aceite, antigo])).toEqual({ tom: "tratar", dias: null }); expect(tomDosPedidos([antigo])).toEqual({ tom: "antigo", dias: null }); expect(tomDosPedidos([antigo, p("f", "1312")])).toEqual({ tom: "recente", dias: 0 });
  expect([textoDoPin("recente", 0), textoDoPin("recente", 1), textoDoPin("urgente", 6), textoDoPin("tratar", null)]).toEqual(["Hoje", "1 dia", "6 dias", "A tratar"]); expect(legendaDoMapa({ atencao: 2, urgente: 5 })).toMatchObject({ recente: "Até 1 dia à espera", atencao: "2 a 4 dias", urgente: "5 dias ou mais" });
});
test("só se mexem os que esperam há mais tempo, e só os urgentes", () => { expect(maisUrgentes([p("a", "1312", ha(5)), p("b", "1312", ha(9)), p("c", "1312", ha(4)), p("d", "1312", ha(7)), p("e", "1312", ha(6))], 3)).toEqual(["b", "d", "e"]); });
test("no mesmo sítio ficam juntos para sempre; a poucos quilómetros separam-se ao aproximar", () => {
  const em = (id: string, lon: number) => p(id, "1312", { local: { ponto: [lon, 41.15], precisao: "porta" } }), dados = (b: number) => ({ concelhos: [{ codigo: "1312", pedidos: 2 }], pontos: [em("a", -8.61), em("b", b)] });
  expect(pinsDoMapa(dados(-8.61), 15)).toMatchObject([{ pedidos: 2, juntos: true, ids: ["a", "b"] }]); expect(pinsDoMapa(dados(-8.6), 8)).toMatchObject([{ pedidos: 2, juntos: false }]); expect(pinsDoMapa(dados(-8.6), 15)).toHaveLength(2);
});
test("o mapa abre junto da loja ou, se ela não atende o seu distrito, no primeiro que atende", () => {
  const com = (distritos: string[]) => lugarInicial({ loja: { zona: "Porto", concelho: "1312" }, distritos } as unknown as MapaPedidos);
  expect(com(["Braga", "Porto"])).toEqual({ zona: "Porto", concelho: null, perto: "1312" }); expect(com(["Évora"])).toEqual({ zona: "Évora", concelho: null, perto: null });
});
