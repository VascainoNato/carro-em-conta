import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { JanelaPdf } from "@/components/partilha/JanelaPdf";
import { descarregar } from "@/lib/descarregar";
import { ErroHttp } from "@/lib/http";
import { desenharPaginas } from "@/lib/leitorPdf";
import * as servico from "@/services/partilha.service";
import { useVerPdf } from "./useVerPdf";

jest.mock("@/services/partilha.service");
jest.mock("@/lib/leitorPdf", () => ({ desenharPaginas: jest.fn() }));
jest.mock("@/lib/descarregar", () => ({ descarregar: jest.fn() }));
const api = jest.mocked(servico), PDF = { nome: "tabelauto-clio.pdf", ficheiro: new Blob(["pdf"]) };
const pagina = () => ({ tela: document.createElement("canvas"), texto: "Preço de mercado", ligacoes: [{ url: "https://exemplo.pt/anuncio", x: 10, y: 20, largura: 5, altura: 2 }] });
const montar = () => {
  const cliente = new QueryClient();
  return renderHook(() => useVerPdf({ codigo: "abc" }), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> });
};
beforeEach(() => { jest.resetAllMocks(); api.criarPdf.mockResolvedValue(PDF); jest.mocked(desenharPaginas).mockResolvedValue([pagina()]); });

test("só pede o PDF ao abrir, e abrir outra vez não o pede de novo", async () => {
  const { result } = montar();
  expect(api.criarPdf).not.toHaveBeenCalled();
  act(() => result.current.abrir());
  await waitFor(() => expect(result.current.janela.paginas).toHaveLength(1));
  act(() => result.current.janela.fechar());
  act(() => result.current.abrir());
  expect(result.current.janela.paginas).toHaveLength(1);
  act(() => result.current.janela.descarregar!());
  expect(descarregar).toHaveBeenCalledWith(expect.objectContaining(PDF));
  expect(api.criarPdf).toHaveBeenCalledTimes(1);
});
test("amplia até ao limite e volta ao início ao fechar", async () => {
  const { result } = montar();
  expect(result.current.janela.reduzir).toBeNull();
  for (let i = 0; i < 3; i++) act(() => result.current.janela.ampliar!());
  expect([result.current.janela.ampliacao, result.current.janela.ampliar]).toEqual([3, null]);
  act(() => result.current.janela.fechar());
  expect(result.current.janela.ampliacao).toBe(1);
});
test("se falhar, diz porquê e deixa tentar outra vez", async () => {
  api.criarPdf.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "Sem servidor."));
  const { result } = montar();
  act(() => result.current.abrir());
  await waitFor(() => expect(result.current.janela.erro).toBe("Sem servidor."));
  expect(result.current.janela.descarregar).toBeNull();
  act(() => result.current.janela.tentar());
  await waitFor(() => expect(result.current.janela.paginas).toHaveLength(1));
});
test("a janela mostra a página, o texto dela e os links dos anúncios", () => {
  const fechar = jest.fn(), p = pagina();
  render(<JanelaPdf aberta fechar={fechar} paginas={[p]} erro={null} tentar={jest.fn()} ampliacao={1} ampliar={jest.fn()} reduzir={null} descarregar={jest.fn()} />);
  expect(screen.getByRole("region", { name: "Página 1 de 1" })).toContainElement(p.tela);
  expect(screen.getByText("Preço de mercado")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver o anúncio" })).toHaveAttribute("href", "https://exemplo.pt/anuncio");
  expect(screen.getByRole("button", { name: "Reduzir" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  expect(fechar).toHaveBeenCalled();
});
