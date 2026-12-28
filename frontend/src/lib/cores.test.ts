import { CORES_FERRAMENTA, CORES_PAGINA } from "./cores";

const luz = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test.each(Object.entries({ ...CORES_FERRAMENTA, ...CORES_PAGINA }))("a cor de %s lê-se sobre branco, sobre o seu fundo e com o rato por cima", (_tipo, c) => {
  for (const fundo of ["#ffffff", c.fundo, "#e8eef7"]) expect(contraste(c.texto, fundo)).toBeGreaterThanOrEqual(4.5);
});

test("cada ferramenta e cada página têm a sua cor", () => {
  const destaques = Object.values({ ...CORES_FERRAMENTA, ...CORES_PAGINA }).map((c) => c.destaque);
  expect(new Set(destaques).size).toBe(destaques.length);
});
