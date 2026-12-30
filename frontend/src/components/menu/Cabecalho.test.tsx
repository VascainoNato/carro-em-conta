import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as contas from "@/services/conta.service";
import { escreverPesquisa, limparPesquisa, mudarMenu, mudarPesquisa, useCabecalhoStore } from "@/stores/cabecalho.store";
import type { Consulta } from "@/types/consulta.types";
import type { Conta } from "@/types/conta.types";
import { AvisoSessao } from "@/components/ecras/AvisoSessao";
import { JanelaSaida } from "@/components/ecras/JanelaSaida";
import { useNavegacao } from "@/hooks/useNavegacao";
import { fecharSaida } from "@/stores/saida.store";
import { Cabecalho } from "@/components/menu/Cabecalho";
import { MenuLateral } from "@/components/menu/MenuLateral";

let caminho = "/";
const mudou = jest.fn();
jest.mock("next/navigation", () => ({ usePathname: () => caminho, useRouter: () => ({ push: jest.fn(), replace: mudou }) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/notificacao.service");
const api = jest.mocked(contas);

const ANA = { id: "ana", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "lojista", stand: { nome: "Auto Silva", nif: "501964843", verificado: false }, loja: { id: "l1", nome: "Auto Silva" }, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo", "loja:editar", "colaboradores:gerir", "consultas:loja", "chat:usar", "chat:conversar", "chat:grupos"], criadaEm: "", morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } } } satisfies Conta;
const CLIO: Consulta = { tipo: "avaliacao", id: "um", numero: "TA-7K4M-92QX", nome: null, feitaEm: "2026-12-26T09:05:00.000Z", partilhadaEm: null, mercado: 13200, valor: null, veredicto: { codigo: "caro", mensagem: "Caro" }, contas: null, entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 85000, combustivel: null, caixa: null, preco: null, reparacao: 0 } };

/** O cabeçalho lê tudo das stores e do React Query: basta dizer onde se está e quem tem sessão. */
function montar(onde: string, conta: Conta | null = null, consultas: Consulta[] = [], ecra = <Cabecalho />) {
  caminho = onde;
  const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cliente.setQueryData(["conta"], conta);
  if (conta) cliente.setQueryData(["notificacoes", conta.id], { avisos: [], porLer: 0 });
  if (conta) for (const texto of ["", "clio"]) cliente.setQueryData(["consultas", conta.id, "pesquisa", texto], { itens: consultas, total: consultas.length, paginas: 1 });
  return { cliente, ...render(<QueryClientProvider client={cliente}>{ecra}</QueryClientProvider>) };
}
beforeEach(() => {
  jest.resetAllMocks();
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }) as never;
  mudarMenu(false); fecharSaida();
  limparPesquisa();
});

test("a placa Entrar leva à página da conta e assinala quando se está nela", () => {
  const { unmount } = montar("/comprar");
  const placa = screen.getByRole("link", { name: "Iniciar sessão" });
  expect(placa).toHaveAttribute("href", "/entrar");
  expect(placa).not.toHaveAttribute("aria-current");
  unmount();
  montar("/entrar");
  expect(screen.getByRole("link", { name: "Iniciar sessão" })).toHaveAttribute("aria-current", "page");
});

test("o menu mostra todas as páginas, assinala a atual e fecha ao escolher", () => {
  montar("/vender/particular");
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const menu = within(screen.getByRole("dialog", { name: "Menu" }));
  expect(menu.getAllByRole("link").map((l) => l.textContent)).toEqual(["Início", "Comprar", "Vender", "Comparar", "Calculadora", "Iniciar sessão"]);
  expect(menu.getByRole("link", { name: "Vender" })).toHaveAttribute("aria-current", "page");
  fireEvent.click(menu.getByRole("link", { name: "Comparar" }));
  expect(useCabecalhoStore.getState().menuAberto).toBe(false);
});

test("com sessão, a pesquisa toma o lugar das páginas, e o cabeçalho é o do painel mesmo onde não há menu lateral", () => {
  montar("/painel/conta", ANA);
  for (const nome of ["Iniciar sessão", "Comprar", "Vender", "Comparar", "Calculadora"]) expect(screen.queryByRole("link", { name: nome })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  expect(within(screen.getByRole("dialog", { name: "Menu" })).getByRole("link", { name: "Consultas" })).toHaveAttribute("href", "/painel/consultas");
  act(() => mudarMenu(false));
  expect(screen.getByRole("combobox", { name: "Procurar nas suas consultas" })).toBeInTheDocument();
});

test("a placa do nome abre as opções da conta, e sair pede confirmação", async () => {
  montar("/painel/conta", ANA, [], <><Cabecalho /><JanelaSaida /></>);
  fireEvent.click(screen.getByRole("button", { name: "A sua conta: Auto Silva" }));
  const menu = within(await screen.findByRole("menu"));
  expect(menu.getByText("ana@exemplo.pt")).toBeInTheDocument();
  expect(menu.getByRole("menuitem", { name: "O seu painel" })).toHaveAttribute("href", "/painel");
  expect(menu.getByRole("menuitem", { name: "Editar conta" })).toHaveAttribute("aria-current", "page");
  fireEvent.click(menu.getByRole("menuitem", { name: "Terminar sessão" }));
  fireEvent.click(within(await screen.findByRole("dialog", { name: "Fechar a garagem por hoje?" })).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.fecharSessao).not.toHaveBeenCalled();
});

test("a pesquisa mostra as consultas, com ligação, e fica limpa ao escolher", async () => {
  montar("/painel", ANA, [CLIO]);
  act(() => { escreverPesquisa("clio"); mudarPesquisa(true); });
  const opcao = await screen.findByRole("option", { name: /Renault Clio de 2018/ });
  expect(opcao).toHaveAttribute("href", "/comprar/particular?passo=resultado&consulta=um");
  fireEvent.click(opcao);
  expect(useCabecalhoStore.getState()).toMatchObject({ texto: "", pesquisaAberta: false });
});

test("sem consultas, a pesquisa diz que não há", () => {
  montar("/painel", ANA);
  act(() => mudarPesquisa(true));
  expect(screen.queryByRole("option")).toBeNull();
  expect(screen.getByText(/Ainda não consultou nenhum veículo/)).toBeInTheDocument();
});

test("no painel, o menu do telemóvel tem as páginas do menu lateral e não pede para entrar", () => {
  montar("/vender/profissional", ANA);
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
  const menu = within(screen.getByRole("dialog", { name: "Menu" }));
  expect(menu.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/painel", "/painel/consultas", "/comprar/profissional", "/vender/profissional", "/comparar", "/avancado", "/painel/colaboradores", "/painel/chat", "/painel/conta"]);
  expect(menu.getByRole("link", { name: "Vender" })).toHaveAttribute("aria-current", "page");
  expect(menu.getByRole("link", { name: "Painel" })).not.toHaveAttribute("aria-current");
});

test("o menu lateral tem editar conta e sair; se falhar, o portão volta a abrir e a janela diz porquê", async () => {
  api.fecharSessao.mockImplementation(() => new Promise((_, falhar) => { setTimeout(() => falhar(new Error("Sem ligação.")), 100); }));
  montar("/painel", ANA, [], <><MenuLateral /><JanelaSaida /></>);
  const conta = within(screen.getByRole("list", { name: "Conta" }));
  expect(conta.getByRole("link", { name: "Editar conta" })).toHaveAttribute("href", "/painel/conta");
  fireEvent.click(conta.getByRole("button", { name: "Terminar sessão" }));
  const janela = within(await screen.findByRole("dialog", { name: "Fechar a garagem por hoje?" })), portao = () => document.querySelector("[data-fechada]");
  fireEvent.click(janela.getByRole("button", { name: "Terminar sessão" }));
  await waitFor(() => expect(portao()).not.toBeNull());
  expect(await janela.findByRole("alert")).toHaveTextContent("Sem ligação.");
  expect(portao()).toBeNull(); expect(api.fecharSessao).toHaveBeenCalledTimes(1);
});

const NoInicio = () => { const { comSessao } = useNavegacao(); return <><AvisoSessao caminho={caminho} /><p>{comSessao ? "com conta" : "visitante"}</p></>; };
test("abrir a página inicial com sessão termina-a, sem nunca mostrar a conta", async () => {
  api.fecharSessao.mockResolvedValue(null);
  montar("/", ANA, [], <NoInicio />);
  expect(screen.getByText("visitante")).toBeInTheDocument();
  await waitFor(() => expect(api.fecharSessao).toHaveBeenCalledTimes(1)); expect(mudou).not.toHaveBeenCalled();
});
test("se a API falhar, a página inicial diz que a conta continua aberta e deixa repetir", async () => {
  api.fecharSessao.mockRejectedValueOnce(new Error("Sem ligação.")).mockResolvedValue(null);
  montar("/", ANA, [], <NoInicio />);
  expect(await screen.findByRole("alert")).toHaveTextContent("A sua conta continua aberta");
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull()); expect(api.fecharSessao).toHaveBeenCalledTimes(2);
});
test("chegar à página inicial por dentro do site leva ao painel; um visitante fica nela", async () => {
  const v = montar("/painel", ANA, [], <NoInicio />), cliente = v.cliente;
  caminho = "/"; v.rerender(<QueryClientProvider client={cliente}><NoInicio /></QueryClientProvider>);
  await waitFor(() => expect(mudou).toHaveBeenCalledWith("/painel")); expect(api.fecharSessao).not.toHaveBeenCalled();
  v.unmount(); mudou.mockClear(); montar("/", null, [], <NoInicio />);
  expect(mudou).not.toHaveBeenCalled(); expect(api.fecharSessao).not.toHaveBeenCalled();
});
