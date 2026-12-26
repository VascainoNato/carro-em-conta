import { passoEm, progresso } from "./useCena";

test("a cena começa em 0, acaba em 1 e nunca passa daí", () => {
  expect(progresso(300, 3000, 1000)).toBe(0);
  expect(progresso(-920, 3000, 1000)).toBeCloseTo(0.5);
  expect(progresso(-2000, 3000, 1000)).toBe(1);
  expect(progresso(-100, 800, 1000)).toBe(0);
});

test("os passos dividem o caminho em partes iguais", () => {
  expect([0, 0.32, 0.34, 0.65, 0.67, 1].map((p) => passoEm(p, 3))).toEqual([0, 0, 1, 1, 2, 2]);
});
