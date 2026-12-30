import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PedidosClientes } from "@/components/solicitacoes/PedidosClientes";
import { UsarSimulacao } from "@/components/solicitacoes/UsarSimulacao";
import { entradaPara } from "@/lib/pedidos";
import * as contas from "@/services/conta.service";
import * as lojas from "@/services/loja.service";
import * as api from "@/services/pedido.service";
import { reporPedidos, usePedidosStore } from "@/stores/pedidos.store";
import type { Conta } from "@/types/conta.types";
import type { Equipa } from "@/types/loja.types";
import type { MapaPedidos, PedidoAberto } from "@/types/pedido.types";

let procura = "";
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams(procura) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/pedido.service"); jest.mock("@/services/loja.service");
const aApi = jest.mocked(api);
const PEDIDO: PedidoAberto = { contacto: null, simulacoes: [], grupo: "enviada", aberto: true, nome: "Ana", local: { ponto: [-8.61, 41.12], precisao: "porta" }, espera: { dias: 3, nivel: "atencao" }, id: "s1", operacao: "vender", carro: { marca: "Renault", modelo: "clio", ano: 2018, anoMin: null, anoMax: null, km: 90_000, kmMin: null, kmMax: null, combustivel: null, caixa: null }, prazo: "1-mes", criadaEm: "2026-12-28T10:00:00Z", estado: "enviada", concelho: { codigo: "1317", nome: "Vila Nova de Gaia", zona: "Porto" }, distancia: 10 };
const MAPA: MapaPedidos = { loja: { concelho: "1312", zona: "Porto" }, distritos: ["Porto"], zonas: ["Braga", "Faro", "Porto"], espera: { atencao: 2, urgente: 5 }, total: 3, concelhos: [{ codigo: "0805", pedidos: 2 }, { codigo: "1317", pedidos: 1 }], pontos: [PEDIDO], marcas: ["Renault"] };
const mostrar = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PedidosClientes /></QueryClientProvider>);
const mapa = async () => within(await screen.findByRole("group", { name: "Mapa dos pedidos" }));
const pedida = () => { const { zona, concelho } = aApi.listarPedidos.mock.lastCall![0]; return [zona, concelho]; };

beforeEach(() => {
  jest.clearAllMocks(); act(reporPedidos); procura = ""; jest.mocked(contas).obterConta.mockResolvedValue({ id: "l1", nome: "Zé Norte", tipo: "lojista", stand: null, loja: null, email: "ze@exemplo.pt", morada: { rua: "Rua A", codigoPostal: "4050-262", localidade: "Porto", concelho: { codigo: "1312", nome: "Porto", distrito: "Porto" } }, permissoes: ["solicitacoes:gerir", "solicitacoes:atender"] } as unknown as Conta);
  jest.mocked(lojas).obterEquipa.mockResolvedValue({ colaboradores: [{ id: "l1", nome: "Zé Norte", suspenso: false }, { id: "v1", nome: "Vera", suspenso: false }, { id: "v2", nome: "Rui", suspenso: true }], convites: [] } as unknown as Equipa);
  aApi.obterMapaPedidos.mockResolvedValue(MAPA); aApi.listarPedidos.mockResolvedValue({ itens: [PEDIDO], total: 1, paginas: 1 }); aApi.obterPedido.mockResolvedValue(PEDIDO);
});

const emLista = async () => fireEvent.click(await screen.findByRole("button", { name: "Ver em lista" }));
/** O endereço muda como no navegador, e a página volta a desenhar-se com ele. */
const comEndereco = () => { const troca = jest.spyOn(window.history, "replaceState"); return () => { const url = new URL(String(troca.mock.lastCall![2]), "http://x"); return url.searchParams; }; };
test("abre no mapa, junto da loja, afasta-se até ao país e volta a entrar num distrito e num concelho", async () => {
  mostrar(); const m = await mapa(); expect(screen.queryByRole("heading", { name: /^Pedidos:/ })).toBeNull(); expect(aApi.listarPedidos).not.toHaveBeenCalled(); expect(screen.getByText("3 pedidos no mapa")).toBeInTheDocument();
  fireEvent.click(m.getByRole("button", { name: "Afastar o mapa" })); fireEvent.click(m.getByRole("button", { name: "Afastar o mapa" })); expect(m.getByRole("button", { name: "Afastar o mapa" })).toBeDisabled();
  fireEvent.keyDown(m.getByRole("button", { name: "Faro: 2 pedidos" }), { key: "Enter" }); fireEvent.click(m.getAllByRole("button", { name: "Faro: 2 pedidos" })[0]); expect(usePedidosStore.getState().lugar).toMatchObject({ zona: "Faro", concelho: "0805" });
});
test("em lista veem-se os de todos os distritos, ou os do lugar que se escolheu", async () => {
  mostrar(); await emLista(); expect(await screen.findByRole("heading", { name: "Pedidos: todos os distritos" })).toBeInTheDocument(); await waitFor(() => expect(pedida()).toEqual([null, null])); expect(await screen.findByText("Ana · Vila Nova de Gaia, Porto")).toBeInTheDocument(); expect(screen.getByText("À espera há 3 dias")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ver no mapa" })); fireEvent.change(await screen.findByLabelText("Ir para um concelho ou distrito"), { target: { value: "Coimbra (Coimbra)" } }); await emLista(); await waitFor(() => expect(pedida()).toEqual(["Coimbra", "0603"]));
});
test("um pedido terminado mostra-se na lista, mas não se abre", async () => {
  aApi.listarPedidos.mockResolvedValue({ itens: [{ ...PEDIDO, id: "s8", estado: "aceite", grupo: "encerrada", aberto: false, nome: null, local: null, espera: null }], total: 1, paginas: 1 }); mostrar(); await emLista();
  expect(await screen.findByText("Encerrada pelo cliente")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /Clio/ })).toBeNull();
});
test("carregar num pin abre um cartão sobre o mapa, e dali o pedido", async () => {
  mostrar(); const m = await mapa(); fireEvent.click(await m.findByRole("button", { name: "Pedido: Renault, 3 dias" })); const c = within(m.getByRole("region", { name: "Pedido escolhido" }));
  expect(c.getByText("Ana · Quer vender · Vila Nova de Gaia, Porto")).toBeInTheDocument(); expect(c.getByText("À espera há 3 dias")).toBeInTheDocument(); const abrir = jest.spyOn(window.history, "pushState"); fireEvent.click(c.getByRole("button", { name: "Ver o pedido" })); expect(String(abrir.mock.lastCall![2])).toContain("pedido=s1");
  fireEvent.click(c.getByRole("button", { name: "Fechar o cartão" })); expect(m.queryByRole("region", { name: "Pedido escolhido" })).toBeNull();
});
test("os filtros combinam-se, vão para o endereço e só se aplicam no botão", async () => {
  const lido = comEndereco(); mostrar(); await mapa(); fireEvent.click(screen.getByRole("button", { name: /^Filtros avançados/ })); const f = within(screen.getByRole("form", { name: "Filtros avançados" }));
  expect(f.getByRole("checkbox", { name: "Novas" })).toBeChecked(); expect(f.getByRole("checkbox", { name: "Em andamento" })).toBeChecked(); expect(f.getByRole("checkbox", { name: "Concluídas" })).not.toBeChecked();
  fireEvent.click(f.getByRole("checkbox", { name: "Concluídas" })); fireEvent.change(f.getByLabelText("O cliente"), { target: { value: "vender" } }); fireEvent.change(f.getByLabelText("Distância"), { target: { value: "50" } }); fireEvent.click(f.getByRole("button", { name: "Aplicar filtros" }));
  await waitFor(() => expect(Object.fromEntries(lido())).toMatchObject({ estado: "enviada,tratar,concluida", operacao: "vender", distancia: "50" }));
  for (const n of ["Novas", "Em andamento", "Concluídas"]) fireEvent.click(f.getByRole("checkbox", { name: n })); fireEvent.click(f.getByRole("button", { name: "Aplicar filtros" })); expect(await f.findByRole("alert")).toHaveTextContent("Escolha pelo menos uma situação.");
});
test("com filtros no endereço, vão para o servidor no mapa e na lista, e tiram-se um a um", async () => {
  procura = "ver=solicitacoes&estado=concluida&marca=Renault"; const lido = comEndereco(); mostrar(); await emLista(); await waitFor(() => { for (const f of [aApi.obterMapaPedidos, aApi.listarPedidos]) expect(f.mock.lastCall![0]).toMatchObject({ estado: "concluida", marca: "Renault" }); });
  fireEvent.click(screen.getByRole("button", { name: "Remover o filtro Situação: Concluídas" })); expect(lido().get("estado")).toBeNull(); expect(lido().get("marca")).toBe("Renault");
});
test("a janela diz o primeiro nome, o prazo e onde; não atender pode desfazer-se", async () => {
  procura = "ver=solicitacoes&pedido=s1"; aApi.responderPedido.mockResolvedValue({ ...PEDIDO, estado: "ignorada" }); mostrar();
  const j = within(await screen.findByRole("dialog", { name: /Clio de 2018/ })); expect(j.getByText("Ana · Quer vender · Vila Nova de Gaia, Porto")).toBeInTheDocument(); expect(j.getByText(/Até 1 mês/)).toBeInTheDocument(); expect(j.queryByText(/ponto no mapa/)).toBeNull();
  fireEvent.click(j.getByRole("button", { name: "Não atender" })); await waitFor(() => expect(aApi.responderPedido.mock.calls[0][0]).toEqual({ id: "s1", estado: "ignorada" }));
  fireEvent.click(await screen.findByText("Desfazer")); await waitFor(() => expect(aApi.responderPedido.mock.lastCall![0]).toEqual({ id: "s1", estado: "enviada" }));
});
test("sem o ponto da morada, a janela diz que o local é aproximado", async () => {
  procura = "pedido=s1"; aApi.obterPedido.mockResolvedValue({ ...PEDIDO, local: null }); mostrar(); expect(within(await screen.findByRole("dialog", { name: /Clio de 2018/ })).getByText(/Só se sabe o concelho/)).toBeInTheDocument();
});
test("um pedido que já não existe diz isso", async () => {
  procura = "ver=solicitacoes&pedido=s9"; aApi.obterPedido.mockRejectedValue(new Error("Este pedido já não está disponível.")); mostrar();
  const j = within(await screen.findByRole("dialog", { name: "Pedido de um cliente" })); expect(await j.findByRole("alert")).toHaveTextContent("já não está disponível"); expect(j.queryByRole("button", { name: "Não atender" })).toBeNull();
});
test("os distritos que atende: pelo menos um, e guarda os escolhidos", async () => {
  aApi.escolherDistritos.mockResolvedValue({ distritos: ["Faro"] }); mostrar(); fireEvent.click(await screen.findByRole("button", { name: "Distritos que atendo (1)" })); const j = within(await screen.findByRole("dialog", { name: "Distritos que atendo" }));
  fireEvent.click(j.getByRole("checkbox", { name: "Porto" })); expect(j.getByRole("button", { name: "Guardar" })).toBeDisabled(); fireEvent.click(j.getByRole("checkbox", { name: "Faro" })); fireEvent.click(j.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText("Distritos guardados.")).toBeInTheDocument(); expect(aApi.escolherDistritos.mock.calls[0][0]).toEqual(["Faro"]);
});
test("um pedido que chega com a página aberta é anunciado e abre-se dali; os que já lá estavam não", async () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } }); render(<QueryClientProvider client={cliente}><PedidosClientes /></QueryClientProvider>); await mapa(); expect(screen.queryByText(/^Novo pedido/)).toBeNull();
  aApi.obterMapaPedidos.mockResolvedValue({ ...MAPA, total: 4, pontos: [{ ...PEDIDO, id: "s2", concelho: { codigo: "0805", nome: "Faro", zona: "Faro" }, carro: { ...PEDIDO.carro, marca: "Seat", modelo: "ibiza" } }, ...MAPA.pontos] }); await act(() => cliente.invalidateQueries({ queryKey: ["pedidos"] }));
  expect(await screen.findByText("Novo pedido em Faro")).toBeInTheDocument(); expect(screen.getByText("Seat Ibiza")).toBeInTheDocument(); fireEvent.click(screen.getByRole("button", { name: "Fechar o aviso" })); expect(screen.queryByText(/^Novo pedido/)).toBeNull();
});
test("se falhar, diz e deixa tentar outra vez", async () => {
  aApi.obterMapaPedidos.mockRejectedValueOnce(new Error("Sem ligação.")); mostrar(); fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" })); expect(await mapa()).toBeTruthy();
});

const ACEITE: PedidoAberto = { ...PEDIDO, estado: "aceite", grupo: "tratar", espera: null, contacto: { nome: "Ana Silva", email: "ana@exemplo.pt" }, atendimento: { responsavel: { id: "l1", nome: "Zé Norte" }, consulta: null, conversa: null, desde: "2026-12-28T11:00:00Z" } };
const janela = async () => within(await screen.findByRole("dialog", { name: /Clio de 2018/ }));
test("ao aceitar escolhe-se quem trata; o contacto só aparece depois, e quem não trata não simula", async () => {
  procura = "ver=solicitacoes&pedido=s1"; aApi.aceitarPedido.mockResolvedValue(ACEITE); mostrar(); const j = await janela(); expect(j.getByText(/aparecem depois de aceitar/)).toBeInTheDocument(); expect(j.getByRole("link", { name: "Simular primeiro" })).toHaveAttribute("href", "/comprar/profissional?pedido=s1");
  await j.findByRole("option", { name: "Vera" }); expect(j.queryByRole("option", { name: "Rui" })).toBeNull(); expect(j.getByLabelText("Quem trata do pedido")).toHaveValue("l1");
  fireEvent.change(j.getByLabelText("Quem trata do pedido"), { target: { value: "v1" } }); aApi.obterPedido.mockResolvedValue({ ...ACEITE, atendimento: { ...ACEITE.atendimento!, responsavel: { id: "v1", nome: "Vera" } } }); fireEvent.click(j.getByRole("button", { name: "Aceitar" }));
  await waitFor(() => expect(aApi.aceitarPedido.mock.calls[0][0]).toEqual({ id: "s1", responsavel: "v1" })); const d = within(await screen.findByRole("dialog", { name: "Pedido aceite" })); expect(d.getByText("ana@exemplo.pt")).toBeInTheDocument(); expect(d.getByText(/Vera/)).toBeInTheDocument(); expect(d.queryByRole("link", { name: "Fazer simulação" })).toBeNull();
});
test("depois de aceitar, a janela pergunta o que fazer: simular agora ou deixar para depois", async () => {
  procura = "ver=solicitacoes&pedido=s1"; aApi.aceitarPedido.mockResolvedValue(ACEITE); mostrar(); const j = await janela(); await j.findByRole("option", { name: "Vera" }); aApi.obterPedido.mockResolvedValue(ACEITE); fireEvent.click(j.getByRole("button", { name: "Aceitar" }));
  const d = within(await screen.findByRole("dialog", { name: "Pedido aceite" })); expect(d.getByText("O que quer fazer agora?")).toBeInTheDocument(); expect(d.getByRole("link", { name: "Fazer simulação" })).toHaveAttribute("href", "/comprar/profissional?pedido=s1"); expect(d.getByRole("button", { name: "Deixar para depois" })).toBeEnabled(); expect(aApi.usarSimulacao).not.toHaveBeenCalled();
});
test("as simulações ficam no pedido, e usa-se uma delas", async () => {
  procura = "pedido=s1"; aApi.obterPedido.mockResolvedValue({ ...ACEITE, simulacoes: [{ id: "c1", numero: "TA-AAAA-1111", valor: 8500, feitaEm: "2026-12-28T12:00:00Z" }] }); aApi.usarSimulacao.mockResolvedValue(ACEITE); mostrar(); const j = await janela();
  expect(await j.findByRole("link", { name: /Abrir a simulação TA-AAAA-1111/ })).toHaveAttribute("href", "/comprar/profissional?passo=resultado&consulta=c1"); expect(j.getByRole("link", { name: "Nova simulação" })).toBeInTheDocument();
  fireEvent.click(j.getByRole("button", { name: "Usar a simulação TA-AAAA-1111" })); await waitFor(() => expect(aApi.usarSimulacao.mock.calls[0][0]).toEqual({ id: "s1", consulta: "c1" }));
});
const COM_SIMULACAO: PedidoAberto = { ...PEDIDO, simulacoes: [{ id: "c1", numero: "TA-AAAA-1111", valor: 8500, feitaEm: "2026-12-28T12:00:00Z" }] };
const resultado = (pedido: PedidoAberto, consulta = "c1") => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><UsarSimulacao pedido={pedido} consulta={consulta} /></QueryClientProvider>);
test("no resultado pergunta se quer responder com ela; agora não deixa mudar de ideias", async () => {
  aApi.usarSimulacao.mockResolvedValue(ACEITE); resultado(COM_SIMULACAO); expect(screen.getByRole("heading", { name: "Quer responder com esta consulta?" })).toBeInTheDocument(); expect(screen.getByText(/a sua loja aceita o pedido/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Agora não" })); expect(screen.getByText(/Simulação guardada no pedido/)).toBeInTheDocument(); expect(aApi.usarSimulacao).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole("button", { name: "Responder com esta" })); fireEvent.click(screen.getByRole("button", { name: "Usar esta consulta" })); await waitFor(() => expect(aApi.usarSimulacao.mock.calls[0][0]).toEqual({ id: "s1", consulta: "c1" }));
});
test("uma consulta que não é simulação deste pedido não pergunta nada", () => { const { container } = resultado(COM_SIMULACAO, "outra"); expect(container).toBeEmptyDOMElement(); });
test("quem trata passa o pedido a outra pessoa ou desiste, com confirmação", async () => {
  procura = "pedido=s1"; aApi.obterPedido.mockResolvedValue(ACEITE); aApi.desistirPedido.mockResolvedValue(null); mostrar(); const j = await janela(); expect(await j.findByRole("link", { name: "Fazer simulação" })).toBeInTheDocument(); await j.findByRole("option", { name: "Vera" });
  fireEvent.change(j.getByLabelText("Quem trata do pedido"), { target: { value: "v1" } }); fireEvent.click(j.getByRole("button", { name: "Passar o pedido" })); await waitFor(() => expect(aApi.atribuirPedido.mock.calls[0][0]).toEqual({ id: "s1", responsavel: "v1" }));
  act(() => usePedidosStore.setState({ responsavel: null })); await waitFor(() => expect(j.getByRole("button", { name: "Deixar de tratar" })).toBeEnabled()); fireEvent.click(j.getByRole("button", { name: "Deixar de tratar" }));
  const c = within(await screen.findByRole("dialog", { name: "Deixar de tratar este pedido?" })); expect(aApi.desistirPedido).not.toHaveBeenCalled(); fireEvent.click(c.getByRole("button", { name: "Deixar de tratar" })); await waitFor(() => expect(aApi.desistirPedido.mock.calls[0][0]).toBe("s1"));
});
test("a entrada da loja vira a operação e não traz preço", () => {
  expect(entradaPara({ ...PEDIDO, carro: { ...PEDIDO.carro, ano: null, anoMin: 2015, anoMax: 2018 } })).toEqual({ operacao: "comprar", marca: "Renault", modelo: "clio", ano: null, anoMin: 2015, anoMax: 2018, km: 90_000, combustivel: null, caixa: null, preco: null, reparacao: 0 });
});
