import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { FolhaProposta } from "@/components/proposta/FolhaProposta";
import { ErroHttp } from "@/lib/http";
import { montarProposta } from "@/lib/vistaProposta";
import * as contas from "@/services/conta.service";
import * as processos from "@/services/processo.service";
import type { Conta } from "@/types/conta.types";
import type { DetalheProcesso } from "@/types/processo.types";
import type { Proposta, PropostaPublica } from "@/types/proposta.types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => "/comprar", useSearchParams: () => new URLSearchParams() }));
jest.mock("@/services/conta.service"); jest.mock("@/services/processo.service");
const api = jest.mocked(processos), escrever = jest.fn(async () => {});
const PUBLICA: PropostaPublica = { operacao: "comprar", carro: { marca: "Renault", modelo: "clio", ano: 2018, km: null, combustivel: null, caixa: "manual" }, preco: 8000.5, cliente: "Sr. Alves", mensagem: "Pagamos no próprio dia.", criadaEm: "2026-12-28T10:00:00Z", validaAte: "2027-01-04", expirada: false, loja: "Auto Silva", vendedor: "Rita", contacto: "rita@exemplo.pt" };
const proposta = (p: Partial<Proposta> = {}): Proposta => ({ id: "p1", codigo: "a".repeat(32), cliente: "Sr. Alves", email: null, enviadaEm: null, preco: 8000, validaAte: "2027-01-04", criadaEm: "2026-12-28T10:00:00Z", estado: "valida", ...p });
const detalhe = (p: DetalheProcesso["proposta"]) => ({
  consulta: { id: "X", numero: "TA-7K4M-92QX", nome: null, tipo: "avaliacao", feitaEm: new Date().toISOString(), mercado: 9000, valor: 8500, veredicto: null, entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 80000 }, contas: { operacao: "comprar", objetivo: 1000, reparacao: 0, iva: false } },
  autor: { id: "r1", nome: "Rita" }, processo: { estado: "aprovada", versao: 2, desde: new Date().toISOString(), aprovada: true, precoFinal: null, motivo: null, acimaDoLimite: null, acoes: ["propor", "perder"], destinos: [], coluna: null },
  propria: true, valorInicial: 8500, contas: null, profissional: true, proposta: p, eventos: [],
}) as unknown as DetalheProcesso;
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
  await waitFor(() => expect(api.criarProposta).toHaveBeenCalledWith("X", { cliente: "Sr. Alves", preco: 8000, dias: 15, mensagem: null, email: null }));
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
test("o cliente vê o carro, o preço e a validade, sem campos vazios", () => {
  const { container, rerender } = render(<FolhaProposta p={montarProposta(PUBLICA)} pdf={null} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Proposta para comprar o seu carro"); expect(container.textContent).toMatch(/8\.000,50/); expect(screen.getByText("Válida até 04/01/2027")).toBeTruthy();
  expect(screen.queryByText("Quilómetros")).toBeNull(); expect(screen.getByRole("link", { name: "Responder por email" }).getAttribute("href")).toContain("mailto:rita@exemplo.pt");
  rerender(<FolhaProposta p={montarProposta({ ...PUBLICA, expirada: true, operacao: "vender" })} pdf={null} />);
  expect(screen.getByText("A validade terminou a 04/01/2027")).toBeTruthy(); expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Proposta de venda");
});
