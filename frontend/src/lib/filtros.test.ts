import { escreverFiltros, etiquetasDe, filtrosSchema, lerFiltros, SEM_FILTROS, tirar } from "./filtros";
import { validar } from "./regras";

const ler = (q: string) => lerFiltros(new URLSearchParams(q)), limpo = (s: string) => s.replace(/\u00a0/g, " ");

test("o que se escreve sai pronto para a API, e os campos vazios não filtram", () => {
  expect(validar(filtrosSchema, SEM_FILTROS)).toEqual({ dados: {}, erros: {} });
  expect(validar(filtrosSchema, { ...SEM_FILTROS, veiculo: " bmw ", kmMin: "10.000", valorMax: "98.600,50", anoMin: "2024", dataMin: "2026-12-20" }).dados).toEqual({ veiculo: "bmw", kmMin: 10000, valorMax: 98600.5, anoMin: 2024, dataMin: "2026-12-20" });
});
test("um intervalo ao contrário, um ano incompleto ou um texto comprido marcam o campo certo", () => {
  expect(Object.keys(validar(filtrosSchema, { ...SEM_FILTROS, kmMin: "20.000", kmMax: "10.000", dataMin: "2026-12-20", dataMax: "2026-12-19" }).erros).sort()).toEqual(["dataMax", "kmMax"]);
  expect(Object.keys(validar(filtrosSchema, { ...SEM_FILTROS, anoMin: "20", nome: "x".repeat(61) }).erros).sort()).toEqual(["anoMin", "nome"]);
  expect(validar(filtrosSchema, { ...SEM_FILTROS, kmMin: "0", kmMax: "0" }).dados).toEqual({ kmMin: 0, kmMax: 0 });
});
test("o endereço guarda os filtros, e o que lá não serve é ignorado", () => {
  const f = { veiculo: "bmw m3", kmMin: 0, kmMax: 20000, valorMin: 98600.5, resultado: "compensa" };
  expect(ler(new URLSearchParams(Object.entries(f).map(([c, v]) => [c, String(v)])).toString())).toEqual(f);
  expect(ler("kmMin=abc&anoMin=20&resultado=x&dataMin=ontem&veiculo=clio&outra=1")).toEqual({ veiculo: "clio" });
  expect(ler("kmMin=9&kmMax=1")).toEqual({ kmMin: 9 });
  expect(escreverFiltros(f)).toMatchObject({ kmMin: "0", kmMax: "20.000", valorMin: "98.600,5", anoMin: "" });
});
test("cada filtro em uso tem uma etiqueta, e remove-se inteiro", () => {
  const f = { nome: "Ana", resultado: "caro", anoMin: 2024, anoMax: 2024, kmMax: 20000, precoMin: 5000, precoMax: 9000 };
  expect(etiquetasDe(f).map((e) => limpo(e.texto))).toEqual(["Nome ou número: Ana", "Resultado: Caro", "Ano do veículo: 2024", "Quilómetros: até 20.000 km", "Preço que indicou: 5.000 € a 9.000 €"]);
  expect(tirar(f, etiquetasDe(f)[4].campos)).toEqual({ nome: "Ana", resultado: "caro", anoMin: 2024, anoMax: 2024, kmMax: 20000 });
});
