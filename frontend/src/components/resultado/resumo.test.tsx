import { fireEvent, render, screen } from "@testing-library/react";
import { CampoLucro } from "@/components/campos/CampoVisto";
import { ReguaPreco } from "@/components/resultado/ReguaPreco";
import { ResumoFactos } from "@/components/resultado/ResumoFactos";

test("sem factos nem régua, não fica um cartão vazio", () => {
  const { container } = render(<><ResumoFactos factos={[]} base={{ nivel: "Alta", texto: "x", explicacao: "y" }} /><ReguaPreco regua={null} /></>);
  expect(container).toBeEmptyDOMElement();
});
test("os factos vêm em lista, com a base da comparação", () => {
  render(<ResumoFactos conclusao={{ tom: "mau", titulo: "Caro", texto: "Este veículo custa mais." }} factos={[{ texto: "Um." }, { texto: "Dois.", tom: "bom" }]} base={{ nivel: "Média", texto: "16 veículos de 3 sites.", explicacao: "Porque sim." }} />);
  expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Um.", "Dois."]);
  expect(screen.getByText("Caro")).toBeInTheDocument();
  expect(screen.getByText("Base da comparação: média.")).toBeInTheDocument();
});
test("a régua lê-se sem a ver: as cinco marcas e o preço do veículo", () => {
  const marcas = ["O mais barato", "Preço baixo", "Preço de mercado", "Preço alto", "O mais caro"].map((rotulo, i) => ({ id: rotulo, rotulo, valor: `${i} €`, x: 25 * i }));
  render(<ReguaPreco regua={{ marcas, carro: { rotulo: "Preço pedido", valor: "9 €", x: 100 }, legenda: "Cada parte tem um quarto dos veículos." }} />);
  expect(screen.getAllByRole("term")).toHaveLength(5);
  expect(screen.getByText("Preço pedido: 9 €.", { exact: false, selector: ".sr-only" })).toBeInTheDocument();
});
test("o visto do lucro muda com um clique no texto", () => {
  const mudar = jest.fn();
  render(<CampoLucro valor mudar={mudar} />);
  expect(screen.getByRole("switch", { name: /revender com lucro/ })).toBeChecked();
  fireEvent.click(screen.getByText(/revender com lucro/));
  expect(mudar).toHaveBeenCalledWith(false);
});
