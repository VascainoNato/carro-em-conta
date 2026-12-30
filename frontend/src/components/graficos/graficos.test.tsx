import { render } from "@testing-library/react";
import { GraficoBarras } from "@/components/graficos/GraficoBarras";
import { GraficoLinha } from "@/components/graficos/GraficoLinha";
import { montarBarras, montarLinha } from "@/lib/escalas";

const PONTOS = [2020, 2021, 2022].map((ano, i) => ({ id: String(ano), rotulo: String(ano), valor: i * 1000, detalhe: "3 anúncios" }));
const linhas = (destaque?: string, cor?: string) => [...render(<GraficoBarras titulo="Preço por ano" barras={montarBarras(PONTOS, destaque)} cor={cor} />).container.querySelectorAll("li")];
const cores = (l: Element[]) => l.map((x) => x.querySelector("[data-percorrido]")?.classList.contains("text-sol"));

test("só o veículo em destaque é amarelo; sem destaque, são todos", () => {
  const um = linhas("2021"); expect(cores(um).slice(1)).toEqual([true, false]); expect(um.map((l) => l.hasAttribute("data-destaque"))).toEqual([false, true, false]);
  for (const nenhum of [undefined, "nenhuma"]) { const l = linhas(nenhum); expect(cores(l).slice(1)).toEqual([true, true]); expect(l.some((x) => x.hasAttribute("data-destaque") && nenhum)).toBe(false); }
});
test("sem valor fica a estrada vazia, para não parecer um preço", () => {
  const [vazia, comValor] = linhas(); expect(vazia.querySelector("svg")).toBeNull(); expect(comValor.querySelector("svg")).not.toBeNull();
});
test("onde se comparam vários veículos, cada gráfico tem a cor do seu", () => {
  expect(linhas("2021", "text-white").slice(1).every((l) => l.querySelector("svg")!.classList.contains("text-white"))).toBe(true);
});
test("a linha do preço tem o veículo na ponta da estrada e continua a ler-se em tabela", () => {
  const { container } = render(<GraficoLinha titulo="Evolução do preço" linha={montarLinha(PONTOS)!} />);
  expect(container.querySelector(".quadro-estrada")).not.toBeNull(); expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
});
