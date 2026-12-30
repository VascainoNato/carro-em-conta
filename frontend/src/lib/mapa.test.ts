import { CONCELHOS, degrauDe, lugarDe, marcadores, procurarLugar, vistaDe, ZONAS } from "./mapa";

const ponto = (id: string, marca = "Renault") => ({ id, marca });
test("tem os 308 concelhos e as 20 zonas, com o centro dentro da caixa", () => {
  expect(Object.keys(CONCELHOS)).toHaveLength(308); expect(Object.keys(ZONAS)).toHaveLength(20);
  for (const c of Object.values(CONCELHOS)) { const [x, y, l, a] = c.caixa, [cx, cy, folga] = c.centro; expect(ZONAS[c.zona]).toBeDefined(); expect(cx > x && cx < x + l && cy > y && cy < y + a && folga > 0).toBe(true); }
});
test("um pedido é uma placa dentro do concelho, sempre no mesmo sítio", () => {
  const v = vistaDe({ zona: "Porto", concelho: "1317", perto: null }), uma = marcadores([{ codigo: "1317", pedidos: 1, pontos: [ponto("a")] }], v, 400), [x, y, l, a] = CONCELHOS["1317"].caixa;
  expect(uma).toEqual(marcadores([{ codigo: "1317", pedidos: 1, pontos: [ponto("a")] }], v, 400)); expect(uma[0].pedido?.id).toBe("a");
  const mx = (uma[0].x * 8 - v.x) / v.k, my = (uma[0].y * 10 - v.y) / v.k; expect(mx > x && mx < x + l && my > y && my < y + a).toBe(true);
});
test("quando as placas não cabem fica o número, e nenhuma tapa outra", () => {
  const v = vistaDe({ zona: "Porto", concelho: null, perto: null }), todos = Object.entries(CONCELHOS).filter(([, c]) => c.zona === "Porto").map(([codigo]) => ({ codigo, pedidos: 1, pontos: [ponto(codigo, "Volkswagen")] })), m = marcadores(todos, v, 328);
  expect(m).toHaveLength(18); expect(m.some((x) => x.grupo)).toBe(true);
  const placas = m.filter((x) => x.pedido).map((p) => ({ x: (p.x / 100) * 328, y: (p.y / 100) * 410 }));
  for (const [i, a] of placas.entries()) for (const b of placas.slice(i + 1)) expect(Math.abs(a.x - b.x) >= 99 || Math.abs(a.y - b.y) >= 25).toBe(true);
  expect(marcadores([{ codigo: "1312", pedidos: 900, pontos: [ponto("a")] }], v, 328)).toMatchObject([{ grupo: { concelho: "1312", quantos: 900 } }]);
});
test("a pesquisa não liga a acentos, e a escala tem cinco degraus", () => {
  expect(procurarLugar("evora").slice(0, 2)).toEqual(["Distrito: Évora", "Évora (Évora)"]); expect(procurarLugar("  ")).toEqual([]); expect(lugarDe("Évora (Évora)")).toEqual({ zona: "Évora", concelho: "0705", perto: null }); expect(lugarDe("évo")).toBeNull();
  expect([0, 1, 4, 5, 10, 99].map(degrauDe)).toEqual([0, 1, 2, 3, 4, 4]);
});
