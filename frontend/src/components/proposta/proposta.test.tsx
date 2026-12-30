import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { FolhaProposta } from "@/components/proposta/FolhaProposta";
import { ErroHttp } from "@/lib/http";
import { montarProposta } from "@/lib/vistaProposta";
import * as contas from "@/services/conta.service";
import * as solicitacoes from "@/services/solicitacao.service";
import * as processos from "@/services/processo.service";
import type { Conta } from "@/types/conta.types";
import type { DetalheProcesso } from "@/types/processo.types";
import type { Proposta, PropostaPublica } from "@/types/proposta.types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => "/comprar", useSearchParams: () => new URLSearchParams() }));
jest.mock("@/services/conta.service"); jest.mock("@/services/solicitacao.service"); jest.mock("@/services/processo.service");
const CODIGO = "a".repeat(32), api = jest.mocked(processos), escrever = jest.fn(async () => {});
const PUBLICA: PropostaPublica = { operacao: "comprar", carro: { marca: "Renault", modelo: "clio", ano: 2018, km: null, combustivel: null, caixa: "manual" }, precoDe: null, preco: 8000.5, cliente: "Sr. Alves", mensagem: "Pagamos no próprio dia.", criadaEm: "2026-12-28T10:00:00Z", validaAte: "2027-01-04", expirada: false, loja: "Auto Silva", vendedor: "Rita", contacto: "rita@exemplo.pt", pedido: false };
const proposta = (p: Partial<Proposta> = {}): Proposta => ({ id: "p1", codigo: "a".repeat(32), cliente: "Sr. Alves", email: null, enviadaEm: null, precoDe: null, preco: 8000, validaAte: "2027-01-04", criadaEm: "2026-12-28T10:00:00Z", estado: "valida", ...p });
const detalhe = ({ operacao = "comprar", outrasContas = false, ...p }: Partial<DetalheProcesso["proposta"]>) => ({
  consulta: { id: "X", numero: "TA-7K4M-92QX", nome: null, tipo: "avaliacao", feitaEm: new Date().toISOString(), mercado: 9000, valor: 8500, veredicto: null, entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 80000 }, contas: { operacao: "comprar", objetivo: 1000, reparacao: 0, iva: false } },
  autor: { id: "r1", nome: "Rita" }, processo: { estado: "aprovada", versao: 2, desde: new Date().toISOString(), aprovada: true, precoFinal: null, motivo: null, acimaDoLimite: null, acoes: ["propor", "perder"], destinos: [], coluna: null },
  propria: true, valorInicial: 8500, contas: null, profissional: true, proposta: { operacao, outrasContas, ...p }, eventos: [],
}) as unknown as DetalheProcesso;
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } }), folha = (p: PropostaPublica) => <QueryClientProvider client={cliente}><FolhaProposta p={montarProposta(p)} codigo={CODIGO} pdf={null} /></QueryClientProvider>;
const mostrar = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PainelProcesso consulta="X" /></QueryClientProvider>);

beforeEach(() => {
  jest.clearAllMocks(); Object.assign(navigator, { clipboard: { writeText: escrever } });
  jest.mocked(contas).obterConta.mockResolvedValue({ id: "r1", nome: "Rita", tipo: "vendedor", loja: { id: "l1", nome: "Auto Silva" }, permissoes: ["processos:usar"], stand: null, telemovel: null, criadaEm: "2026-01-01T00:00:00Z", email: "rita@exemplo.pt", morada: { rua: "Rua A", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { nome: "Lisboa", distrito: "Lisboa" } } } as unknown as Conta);
  api.obterQuadro.mockResolvedValue({ versao: 0, colunas: [] }); api.obterPropostas.mockResolvedValue([]);
});

test("valida, não passa do máximo aprovado e, no fim, dá o link", async () => {
  api.obterProcesso.mockResolvedValue(detalhe({ pode: "sim", maximo: 8500, minimo: null, aprovado: { de: null, ate: 8500 } })); api.criarProposta.mockResolvedValue([proposta()]);
  mostrar();
  fireEvent.click(await screen.findByRole("button", { name: "Enviar proposta" }));
  const janela = await screen.findByRole("dialog", { name: "Proposta ao cliente" }), criar = () => fireEvent.click(within(janela).getByRole("button", { name: "Criar proposta" }));
  expect(within(janela).getByText(/Máximo aprovado: 8.500/)).toBeTruthy();
  criar(); expect(await within(janela).findByText("Indique o nome do cliente.")).toBeTruthy(); expect(within(janela).getByText("Indique o preço.")).toBeTruthy();
  fireEvent.change(within(janela).getByLabelText("Nome do cliente"), { target: { value: "Sr. Alves" } }); fireEvent.change(within(janela).getByLabelText("Preço"), { target: { value: "8600" } });
  criar(); expect(await within(janela).findByText(/O máximo aprovado é 8.500/)).toBeTruthy(); expect(api.criarProposta).not.toHaveBeenCalled();
  fireEvent.change(within(janela).getByLabelText("Preço"), { target: { value: "8000" } }); fireEvent.click(within(janela).getByText("15 dias")); criar();
  await waitFor(() => expect(api.criarProposta).toHaveBeenCalledWith("X", { cliente: "Sr. Alves", precoDe: null, preco: 8000, dias: 15, mensagem: null, email: null }));
  const criada = await screen.findByRole("dialog", { name: "Proposta criada" }); fireEvent.click(within(criada).getByRole("button", { name: "Copiar link" }));
  await waitFor(() => expect(escrever).toHaveBeenCalledWith(`${window.location.origin}/proposta/${"a".repeat(32)}`));
});
test("com email muda o botão, e o erro da API fica no campo", async () => {
  api.obterProcesso.mockResolvedValue(detalhe({ pode: "sim", maximo: null, minimo: null, aprovado: null })); api.criarProposta.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Há campos por corrigir.", undefined, [{ campo: "preco", mensagem: "O máximo aprovado é 7000 €." }]));
  mostrar();
  fireEvent.click(await screen.findByRole("button", { name: "Enviar proposta" }));
  const janela = await screen.findByRole("dialog"), por = (nome: string, value: string) => fireEvent.change(within(janela).getByLabelText(nome), { target: { value } });
  por("Nome do cliente", "Ana"); por("Preço", "8000"); por("Email do cliente (opcional)", "ana@exemplo.pt");
  fireEvent.click(within(janela).getByRole("button", { name: "Criar e enviar" }));
  expect(await within(janela).findByText("O máximo aprovado é 7000 €.")).toBeTruthy();
});
test("sem aprovação não há botão, e diz-se o que falta; as propostas podem desativar-se", async () => {
  api.obterProcesso.mockResolvedValue(detalhe({ pode: "por-aprovar", maximo: null, minimo: null, aprovado: null })); api.obterPropostas.mockResolvedValue([proposta({ email: "a@b.pt", enviadaEm: "2026-12-28T10:01:00Z" })]); api.desativarProposta.mockResolvedValue([proposta({ estado: "desativada" })]);
  mostrar();
  expect(await screen.findByText(/peça primeiro a avaliação do gerente/)).toBeTruthy(); expect(screen.queryByRole("button", { name: "Enviar proposta" })).toBeNull();
  expect(await screen.findByText("Válida até 04/01/2027 · Enviada para a@b.pt")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Desativar a proposta para Sr. Alves" }));
  expect(await screen.findByText("Desativada")).toBeTruthy(); expect(screen.queryByRole("button", { name: /Copiar o link/ })).toBeNull();
});
test("o cliente vê o veículo, o preço e a validade, sem campos vazios", () => {
  const { container, rerender } = render(folha(PUBLICA));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Proposta para comprar o seu veículo"); expect(container.textContent).toMatch(/8\.000,50/); expect(screen.getByText("Válida até 04/01/2027")).toBeTruthy();
  expect(screen.queryByText("Quilómetros")).toBeNull(); expect(screen.getByRole("link", { name: "Responder por email" }).getAttribute("href")).toContain("mailto:rita@exemplo.pt");
  rerender(folha({ ...PUBLICA, expirada: true, operacao: "vender" }));
  expect(screen.getByText("A validade terminou a 04/01/2027")).toBeTruthy(); expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Proposta de venda");
});

test("num intervalo pedem-se os dois valores, por ordem, e vê-se o que cada um dá à loja", async () => {
  api.obterProcesso.mockResolvedValue(detalhe({ pode: "sim", operacao: "vender", outrasContas: true, maximo: null, minimo: null, aprovado: null })); api.criarProposta.mockResolvedValue([proposta({ precoDe: 9000, preco: 10000 })]);
  const visto = (preco: number, lucro: number, margem: number) => ({ preco, lucro, margem, mercado: null, veredicto: null }); api.experimentarPreco.mockResolvedValue({ de: visto(9000, 450, 5), ate: visto(10000, 1450, 14.5) });
  mostrar(); fireEvent.click(await screen.findByRole("button", { name: "Enviar proposta" })); const janela = within(await screen.findByRole("dialog", { name: "Proposta ao cliente" })), por = (nome: string, value: string) => fireEvent.change(janela.getByLabelText(nome), { target: { value } });
  expect(janela.getByText(/O preço a que vende ao cliente/)).toBeTruthy(); por("Nome do cliente", "Ana"); fireEvent.click(janela.getByText("Intervalo")); por("De", "10000"); por("Até", "9000"); fireEvent.click(janela.getByRole("button", { name: "Criar proposta" }));
  expect(await janela.findByText("Indique um valor acima do primeiro.")).toBeTruthy(); expect(api.criarProposta).not.toHaveBeenCalled();
  por("De", "9000"); por("Até", "10000"); expect(await janela.findByText(/\(5% deste preço\)/)).toBeTruthy(); expect(janela.getByText(/\(14,5% deste preço\)/)).toBeTruthy(); expect(janela.getByText(/se pagar 8.500/)).toBeTruthy();
  expect(api.experimentarPreco.mock.lastCall![1]).toMatchObject({ preco: { de: 9000, ate: 10000 }, proposta: true });
  fireEvent.click(janela.getByRole("button", { name: "Criar proposta" })); await waitFor(() => expect(api.criarProposta).toHaveBeenCalledWith("X", expect.objectContaining({ precoDe: 9000, preco: 10000 })));
});
test("o cliente vê o intervalo na estrada, e a loja só uma vez quando o vendedor tem o mesmo nome", () => {
  const { container } = render(folha({ ...PUBLICA, precoDe: 7000, preco: 8000, vendedor: "Auto Silva" })), t = container.textContent!.replaceAll("\u00a0", " ");
  expect(t).toMatch(/7\.?000 € a 8\.?000 €/); expect(screen.getByRole("heading", { name: "Intervalo proposto" })).toBeTruthy(); expect(screen.getAllByText("Auto Silva")).toHaveLength(2); expect(screen.getByRole("link", { name: "Voltar" })).toBeTruthy();
});
test("sem sessão, quem fez o pedido no site é levado a entrar", async () => {
  jest.mocked(contas).obterConta.mockResolvedValue(null as never); cliente.clear(); render(folha({ ...PUBLICA, pedido: true })); expect((await screen.findByRole("link", { name: "Iniciar sessão" })).getAttribute("href")).toBe("/entrar"); expect(screen.getByRole("link", { name: "Responder por email" })).toBeTruthy();
});
test("com sessão, fala-se com o stand a partir da proposta, com uma mensagem que se pode mudar", async () => {
  jest.mocked(contas).obterConta.mockResolvedValue({ id: "c1", nome: "Ana", tipo: "particular", loja: null, permissoes: ["solicitacoes:fazer"], stand: null, telemovel: null, criadaEm: "2026-01-01T00:00:00Z", email: "ana@exemplo.pt", morada: { rua: "Rua A", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { nome: "Lisboa", distrito: "Lisboa" } } } as unknown as Conta); cliente.clear();
  const s = { id: "s1", consulta: "k1", numero: "TA-1", operacao: "comprar", carro: { marca: "Renault", modelo: "clio", ano: 2018, anoMin: null, anoMax: null, km: null, kmMin: null, kmMax: null, combustivel: null, caixa: null }, prazo: null, zonas: null, estado: "aberta", criadaEm: "2026-12-28T10:00:00Z", mudouEm: "2026-12-28T10:00:00Z", stands: 1, perguntar: false };
  const resposta = { id: "a1", stand: "Auto Silva", concelho: "Braga", fase: "proposta", desde: "2026-12-28T10:00:00Z", conversa: null, proposta: { codigo: CODIGO, precoDe: null, preco: 8000, validaAte: "2027-01-04" } }, sApi = jest.mocked(solicitacoes);
  sApi.obterQuadroPedidos.mockResolvedValue({ colunas: [{ id: "proposta", cartoes: [{ id: "a1", solicitacao: s, resposta, desde: resposta.desde }] }] } as never); sApi.responderAoStand.mockResolvedValue({ ...s, respostas: [] } as never);
  render(folha({ ...PUBLICA, pedido: true })); fireEvent.click(await screen.findByRole("button", { name: "Falar com o stand" })); const janela = within(await screen.findByRole("dialog")), texto = janela.getByLabelText<HTMLTextAreaElement>("A sua primeira mensagem");
  expect(texto.value).toBe("Olá! Recebi a proposta do vosso stand para o meu pedido de compra: Renault Clio de 2018. Gostaria de falar sobre ela.");
  fireEvent.change(texto, { target: { value: " " } }); fireEvent.click(janela.getByRole("button", { name: "Enviar e abrir o chat" })); expect(await janela.findByText("Escreva uma mensagem para o stand.")).toBeTruthy(); expect(sApi.responderAoStand).not.toHaveBeenCalled();
  fireEvent.change(texto, { target: { value: "Bom dia" } }); fireEvent.click(janela.getByRole("button", { name: "Enviar e abrir o chat" })); await waitFor(() => expect(sApi.responderAoStand.mock.calls[0][0]).toMatchObject({ solicitacao: "s1", atendimento: "a1", resposta: "falar", mensagem: "Bom dia" }));
});
