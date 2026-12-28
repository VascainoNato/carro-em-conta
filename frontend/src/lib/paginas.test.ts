import { cortarPagina, paginasAVista } from "./paginas";

test("mostra-se sempre a primeira, a última e a atual, sem mudar de tamanho", () => {
  expect(paginasAVista(1, 3)).toEqual([1, 2, 3]);
  expect(paginasAVista(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(paginasAVista(1, 14)).toEqual([1, 2, 3, 4, 5, null, 14]);
  expect(paginasAVista(5, 14)).toEqual([1, null, 4, 5, 6, null, 14]);
  expect(paginasAVista(11, 14)).toEqual([1, null, 10, 11, 12, 13, 14]);
  for (let p = 1; p <= 40; p++) { const m = paginasAVista(p, 40); expect([m.length, m.includes(p), m[0], m.at(-1)]).toEqual([7, true, 1, 40]); }
});
test("uma página que deixou de existir passa para a última", () => {
  const lista = Array.from({ length: 21 }, (_, i) => i);
  expect(cortarPagina(lista, 2, 10).linhas).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  expect(cortarPagina(lista, 9, 10)).toEqual({ linhas: [20], total: 21, pagina: 3, paginas: 3 });
  expect(cortarPagina([], 1, 10)).toEqual({ linhas: [], total: 0, pagina: 1, paginas: 1 });
});
