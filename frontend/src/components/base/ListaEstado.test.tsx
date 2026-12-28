import { render, screen } from "@testing-library/react";
import { ListaEstado } from "@/components/base/ListaEstado";

test("mostra o título e o texto de cada item", () => {
  render(<ListaEstado titulo="Serviços" itens={[{ id: "api", nome: "API", situacao: "ok", texto: "A funcionar" }]} />);
  expect(screen.getByRole("heading", { name: "Serviços" })).toBeInTheDocument();
  expect(screen.getByRole("listitem")).toHaveTextContent("APIA funcionar");
});
