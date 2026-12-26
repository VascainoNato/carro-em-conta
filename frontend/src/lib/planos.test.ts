import { montarPlanos } from "./planos";

const semEspacos = (t: string) => t.replace(/\u00a0/g, " ");
const precos = (...a: Parameters<typeof montarPlanos>) => montarPlanos(...a).planos.map((p) => semEspacos(`${p.preco}${p.unidade} | ${p.conta}`));

test("os pacotes do particular dizem o total e quanto fica cada consulta", () => {
  const { planos, href } = montarPlanos("particular", "mensal");
  expect(planos.map((p) => semEspacos(p.preco))).toEqual(["2,99 €", "9,99 €", "19,99 €"]);
  expect(planos.map((p) => semEspacos(p.pontos[1].texto))).toEqual(["2,99 € por consulta", "2,00 € por consulta", "1,33 € por consulta"]);
  expect(href).toBe("/criar-conta/particular");
});

test("os planos do profissional mostram o valor por mês e o que se paga de cada vez", () => {
  expect(precos("lojista", "mensal")).toEqual(["29 €/mês | + IVA", "69 €/mês | + IVA", "129 €/mês | + IVA"]);
  expect(precos("lojista", "semestral")).toEqual(["26 €/mês | 156 € + IVA, de 6 em 6 meses", "62 €/mês | 372 € + IVA, de 6 em 6 meses", "116 €/mês | 696 € + IVA, de 6 em 6 meses"]);
  expect(precos("lojista", "anual")).toEqual(["24,17 €/mês | 290 € + IVA, por ano", "57,50 €/mês | 690 € + IVA, por ano", "107,50 €/mês | 1.290 € + IVA, por ano"]);
});

test("só o mais caro fica em destaque, e o vendedor extra é só do anual", () => {
  for (const perfil of ["particular", "lojista"] as const) expect(montarPlanos(perfil, "mensal").planos.map((p) => Boolean(p.destaque))).toEqual([false, false, true]);
  expect(montarPlanos("lojista", "anual").planos[1].pontos[0].texto).toBe("5 vendedores + 1 extra");
  expect(montarPlanos("lojista", "semestral").planos[1].pontos[0].texto).toBe("5 vendedores");
});
