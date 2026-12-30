import { comCarro } from "@/lib/percurso";
import { montarCatalogo, procurarCarro } from "./useCatalogo";

const m = (modelo: string, grupo: string | null = null) => ({ modelo, anuncios: 1, grupo, versao: null });

test("só se escolhe o modelo nas marcas com mais do que um", () => {
  const marcas = montarCatalogo([
    { marca: "Opel", modelos: [m("corsa")] },
    { marca: "Mini", modelos: [m("one", "Mini normal (2/3 ou 5 portas)"), m("cooper", "Mini normal (2/3 ou 5 portas)"), m("cabrio one", "Cabrio (descapotável)")] },
  ])!.marcas;
  // A marca com mais anúncios vem primeiro.
  expect(marcas.map((x) => [x.nome, x.quantos])).toEqual([["Mini", "2 modelos"], ["Opel", "1 modelo"]]);
  expect(marcas[1].escolhas).toEqual([]);
  expect(marcas[0].escolhas).toEqual([
    { valor: "", rotulo: "Ainda não sei" }, { valor: "Mini normal (2/3 ou 5 portas)", rotulo: "Mini normal" }, { valor: "Cabrio (descapotável)", rotulo: "Cabrio" },
  ]);
});

test("procura-se por marca, por modelo ou pelos dois, sem acentos", () => {
  const { marcas } = montarCatalogo([{ marca: "Audi", modelos: [m("a3 sportback"), m("a3"), m("q3")] }, { marca: "Citroën", modelos: [m("c3")] }])!;
  const ver = (t: string) => { const r = procurarCarro(marcas, t); return [r.marcas.map((x) => x.nome), r.modelos.map((x) => `${x.marca} ${x.rotulo}`)]; };
  expect(ver(" ")).toEqual([["Audi", "Citroën"], []]);
  expect(ver("citroen")).toEqual([["Citroën"], []]);
  expect(ver("audi a3")).toEqual([[], ["Audi A3", "Audi A3 Sportback"]]);
  expect(ver("audi clio")).toEqual([[], []]);
});

test("o veículo escolhido segue no endereço e lê-se igual do outro lado", () => {
  expect(comCarro("/vender", {})).toBe("/vender");
  expect(comCarro("/vender", { marca: "Opel", modelo: "" })).toBe("/vender?marca=Opel");
  const p = new URL(comCarro("/vender", { marca: "Mini", modelo: "Mini normal (2/3 ou 5 portas)" }), "http://x").searchParams;
  expect([p.get("marca"), p.get("modelo")]).toEqual(["Mini", "Mini normal (2/3 ou 5 portas)"]);
});
