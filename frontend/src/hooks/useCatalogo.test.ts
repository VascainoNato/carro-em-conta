import { comCarro } from "@/lib/percurso";
import { montarCatalogo } from "./useCatalogo";

const m = (modelo: string, grupo: string | null = null) => ({ modelo, anuncios: 1, grupo, versao: null });

test("só se escolhe o modelo nas marcas com mais do que um", () => {
  const marcas = montarCatalogo([
    { marca: "Opel", modelos: [m("corsa")] },
    { marca: "Mini", modelos: [m("one", "Mini normal (2/3 ou 5 portas)"), m("cooper", "Mini normal (2/3 ou 5 portas)"), m("cabrio one", "Cabrio (descapotável)")] },
  ])!.marcas;
  expect(marcas[0].escolhas).toEqual([]);
  expect(marcas[1].modelos).toBe("Mini normal, Cabrio");
  expect(marcas[1].escolhas).toEqual([
    { valor: "Mini normal (2/3 ou 5 portas)", rotulo: "Mini normal" }, { valor: "Cabrio (descapotável)", rotulo: "Cabrio" }, { valor: "", rotulo: "Ainda não sei" },
  ]);
});

test("o carro escolhido segue no endereço e lê-se igual do outro lado", () => {
  expect(comCarro("/vender", {})).toBe("/vender");
  expect(comCarro("/vender", { marca: "Opel", modelo: "" })).toBe("/vender?marca=Opel");
  const p = new URL(comCarro("/vender", { marca: "Mini", modelo: "Mini normal (2/3 ou 5 portas)" }), "http://x").searchParams;
  expect([p.get("marca"), p.get("modelo")]).toEqual(["Mini", "Mini normal (2/3 ou 5 portas)"]);
});
