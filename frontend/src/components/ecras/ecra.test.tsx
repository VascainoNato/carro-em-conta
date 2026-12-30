import { act, fireEvent, render, screen } from "@testing-library/react";
import { CampoNumero } from "@/components/campos/CampoNumero";
import { CampoPesquisa } from "@/components/campos/CampoPesquisa";
import { montarEtapas } from "@/lib/percurso";
import { criarFormulario, FormularioAtual } from "@/stores/formulario.store";
import { EcraPasso } from "@/components/ecras/EcraPasso";
import { Etapas } from "@/components/formularios/Etapas";
import { FormularioPasso } from "@/components/formularios/FormularioPasso";
import { Resposta } from "@/components/resultado/Resposta";
import { Seletor } from "@/components/campos/Seletor";

test("a pesquisa envia o texto e deixa escolher uma sugestão", () => {
  const enviar = jest.fn(), escolher = jest.fn(), escrever = jest.fn();
  render(<CampoPesquisa rotulo="Veículo" botao="Pesquisar" texto="clio" aPesquisar={false} mensagem={null} sugestoes={[{ id: "a", nome: "Renault Clio", detalhe: "2020" }]} {...{ enviar, escolher, escrever }} />);
  fireEvent.change(screen.getByLabelText("Veículo"), { target: { value: "golf" } });
  expect(escrever).toHaveBeenCalledWith("golf");
  fireEvent.click(screen.getByRole("button", { name: /Renault Clio/ }));
  expect(escolher).toHaveBeenCalledWith("a");
  fireEvent.submit(screen.getByRole("search"));
  expect(enviar).toHaveBeenCalledTimes(1);
});
test("o seletor muda de opção", () => {
  const mudar = jest.fn();
  render(<Seletor nome="p" legenda="Sou" valor="a" mudar={mudar} opcoes={[{ valor: "a", rotulo: "Particular" }, { valor: "b", rotulo: "Lojista" }]} />);
  fireEvent.click(screen.getByLabelText("Lojista"));
  expect(mudar).toHaveBeenCalledWith("b");
});
test("a resposta mostra o valor, o veredicto e as contas", () => {
  render(<Resposta carro="Renault Clio" mensagem={null} acoes={null} resposta={{ rotulo: "Máximo", valor: "9.672 €", veredicto: { tom: "bom", mensagem: "Compensa" }, ganho: null, stand: null, lucro: null, contas: [{ rotulo: "Mediana", valor: "12.900 €", resultado: false }], avisos: ["Aviso de IVA"] }} />);
  for (const t of ["9.672 €", "Compensa", "Mediana", "Aviso de IVA"]) expect(screen.getByText(t)).toBeInTheDocument();
});
test("os passos feitos deixam voltar atrás e os seguintes não têm ligação", () => {
  render(<Etapas etapas={montarEtapas("carro", "vender", "lojista")} />);
  expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/", "/vender"]);
  expect(screen.getByText("Passo 3 de 5: O veículo")).toBeInTheDocument();
});
test("a barra dos passos só aparece enquanto se faz a consulta", () => {
  const ecra = (passo: "valores" | "resultado") => <EcraPasso etapas={montarEtapas(passo, "vender", "particular")} passo={passo} titulo="Título" texto="">{null}</EcraPasso>;
  window.scrollTo = jest.fn();
  const { rerender } = render(ecra("valores"));
  expect(screen.getByRole("navigation", { name: "Passos" })).toBeInTheDocument();
  rerender(ecra("resultado"));
  expect(screen.queryByRole("navigation", { name: "Passos" })).not.toBeInTheDocument();
});
test("com erros, o cursor vai para o primeiro campo por corrigir", () => {
  const loja = criarFormulario(null, null), avancar = jest.fn();
  loja.setState({ avancar });
  const props = { loja, botao: "Continuar", voltar: null, aEnviar: false, erro: null };
  const grupos = (erro?: string) => [{ titulo: "Detalhes", campos: [{ id: "ano", rotulo: "Ano", valor: "2009", mascara: "ano" as const }, { id: "km", rotulo: "Quilómetros", valor: "", mascara: "km" as const, erro }] }];
  const { rerender } = render(<FormularioPasso {...props} grupos={grupos()} />);
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(avancar).toHaveBeenCalledTimes(1);
  rerender(<FormularioPasso {...props} grupos={grupos("Falta")} />);
  act(() => loja.setState({ falhas: 1 }));
  expect(screen.getByLabelText("Quilómetros")).toHaveFocus();
});
test("o campo de euros separa os milhares e, ao sair, mostra os cêntimos", () => {
  const alterar = jest.fn(), loja = criarFormulario(null, null);
  loja.setState({ alterar });
  const campo = (valor: string) => <FormularioAtual value={loja}><CampoNumero campo={{ id: "preco", rotulo: "Preço", valor, mascara: "euros" }} /></FormularioAtual>;
  const { rerender } = render(campo(""));
  const input = screen.getByLabelText("Preço");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "6500" } });
  expect(alterar).toHaveBeenCalledWith("preco", "6.500");
  rerender(campo("6.500"));
  expect(input).toHaveValue("6.500");
  fireEvent.blur(input);
  expect(input).toHaveValue("6.500,00");
  fireEvent.focus(input);
  expect(input).toHaveValue("6.500,00");
});
test("o resultado diz que tipo de consulta é, e os passos anteriores não", () => {
  window.scrollTo = jest.fn();
  const ecra = (passo: "valores" | "resultado") => <EcraPasso etapas={montarEtapas(passo, "vender", "particular")} passo={passo} titulo="Título" texto="" ferramenta={{ tipo: "calculadora", detalhe: "Venda" }}>{null}</EcraPasso>;
  const { rerender } = render(ecra("valores")); expect(screen.queryByText("Calculadora · Venda")).toBeNull();
  rerender(ecra("resultado")); expect(screen.getByText("Calculadora · Venda")).toHaveAttribute("data-ferramenta", "calculadora");
});
