import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { JanelaErro } from "@/components/ecras/JanelaErro";
import { criarCliente } from "@/hooks/useErro";
import { PEDIDO_CONTA } from "@/hooks/useConta";
import { useCabecalhoStore } from "@/stores/cabecalho.store";
import { mostrarErro, useErroStore } from "@/stores/erro.store";
import * as contas from "@/services/conta.service";
import type { Conta } from "@/types/conta.types";

const onde = { caminho: "/" };
jest.mock("next/navigation", () => ({ usePathname: () => onde.caminho, useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/services/conta.service");
const CONTA = { id: "eu", nome: "Rui", email: "rui@exemplo.pt", tipo: "particular", stand: null, loja: null, permissoes: [], criadaEm: "", morada: { rua: "", codigoPostal: "", localidade: "", concelho: { codigo: "", nome: "", distrito: "" } } } satisfies Conta;
function montar(caminho: string, conta: Conta | null, ecra: React.ReactNode) {
  onde.caminho = caminho; jest.mocked(contas.obterConta).mockResolvedValue(conta);
  const cliente = criarCliente(); cliente.setQueryData(PEDIDO_CONTA.queryKey, conta);
  return render(<QueryClientProvider client={cliente}>{ecra}</QueryClientProvider>);
}
const semMenu = () => useCabecalhoStore.getState().semMenu;

test("visitante: vai para o início, sem placa de voltar", () => {
  montar("/nao-existe", null, <ErroNaPagina />);
  expect(screen.getByRole("link", { name: "Ir para o início" })).toHaveAttribute("href", "/"); expect(screen.queryByRole("link", { name: "Voltar" })).toBeNull(); expect(semMenu()).toBe(false);
});
test("com sessão, em qualquer página: sem menu lateral e com a placa; ao sair, o menu volta", () => {
  const { unmount } = montar("/nao-existe", CONTA, <ErroNaPagina />);
  expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute("href", "/painel"); expect(semMenu()).toBe(true);
  unmount(); expect(semMenu()).toBe(false);
});
test("no painel, mesmo sem se saber da conta, também há placa", () => {
  montar("/painel/mercado", null, <ErroNaPagina tentar={jest.fn()} />);
  expect(screen.getByRole("link", { name: "Voltar" })).toBeInTheDocument(); expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument(); expect(semMenu()).toBe(true);
});
test("o erro por cima da página fecha-se ao voltar", async () => {
  montar("/painel/mercado", CONTA, <JanelaErro />); mostrarErro(null);
  fireEvent.click(await screen.findByRole("link", { name: "Voltar" })); expect(useErroStore.getState().erro).toBeNull();
});
