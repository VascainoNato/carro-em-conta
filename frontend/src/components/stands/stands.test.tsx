import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Preferencias } from "@/components/conta/Preferencias";
import { PartilharStands } from "@/components/stands/PartilharStands";
import { montarAviso } from "@/lib/notificacoes";
import { dadosQueSeguem, localDe, textoEnviados } from "@/lib/vistaStands";
import * as contas from "@/services/conta.service";
import * as api from "@/services/preferencias.service";
import { reporStands } from "@/stores/stands.store";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { Conta } from "@/types/conta.types";
import type { Notificacao } from "@/types/notificacao.types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/preferencias.service");
const aApi = jest.mocked(api), aContas = jest.mocked(contas);
const conta = (tipo: Conta["tipo"]) => ({ id: "c1", nome: "Ana Silva", email: "ana@exemplo.pt", tipo, stand: null, loja: null, permissoes: [], morada: { rua: "Rua Secreta", codigoPostal: "4050-262", localidade: "Porto", concelho: { codigo: "1312", nome: "Porto", distrito: "Porto" } } }) as unknown as Conta;
const ENTRADA = { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2018, km: 90_000, combustivel: null, caixa: null, preco: 8765, reparacao: 0 } as EntradaAvaliacao;
const A = { id: "a", nome: "Auto Norte", concelho: "Porto", distanciaKm: 0, enviadoEm: null }, B = { id: "b", nome: "Auto Sul", concelho: "Gaia", distanciaKm: 6, enviadoEm: null };
const mostrar = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => { jest.clearAllMocks(); reporStands(); aContas.obterConta.mockResolvedValue(conta("particular")); aApi.obterStands.mockResolvedValue({ preferencia: "perguntar", stands: [A, B] }); });

test("a janela mostra quem recebe e tudo o que segue, sem preços nem morada", async () => {
  mostrar(<PartilharStands consulta="x" entrada={ENTRADA} />);
  fireEvent.click(await screen.findByRole("button", { name: "Escolher stands" }));
  const janela = within(await screen.findByRole("dialog"));
  expect(aApi.enviarAStands).not.toHaveBeenCalled();
  for (const t of ["Ana Silva", "ana@exemplo.pt", "Comprar"]) expect(janela.getByText(t)).toBeInTheDocument();
  expect(janela.queryByText(/8\.765|Rua Secreta/)).toBeNull();
});
test("só seguem os escolhidos, e depois lê-se a quem foi", async () => {
  aApi.enviarAStands.mockResolvedValue({ preferencia: "perguntar", stands: [A, { ...B, enviadoEm: "2026-12-28T10:00:00Z" }] });
  mostrar(<PartilharStands consulta="x" entrada={ENTRADA} />);
  fireEvent.click(await screen.findByRole("button", { name: "Escolher stands" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /Auto Norte/ })); fireEvent.click(screen.getByRole("button", { name: "Enviar a 1 stand" }));
  await waitFor(() => expect(aApi.enviarAStands).toHaveBeenCalledWith("x", ["b"]));
  expect(await screen.findByText("Enviado a Auto Sul.")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
test("sem stands, sem modelo ou numa conta de loja, não aparece nada", async () => {
  aApi.obterStands.mockResolvedValue({ preferencia: "perguntar", stands: [] });
  const { container, unmount } = mostrar(<PartilharStands consulta="x" entrada={ENTRADA} />);
  await waitFor(() => expect(aApi.obterStands).toHaveBeenCalled()); expect(container).toBeEmptyDOMElement(); unmount(); aApi.obterStands.mockClear();
  mostrar(<PartilharStands consulta="x" entrada={{ ...ENTRADA, modelo: null }} />); await waitFor(() => expect(aContas.obterConta).toHaveBeenCalledTimes(2));
  aContas.obterConta.mockResolvedValue(conta("lojista")); mostrar(<PartilharStands consulta="x" entrada={ENTRADA} />); await waitFor(() => expect(aContas.obterConta).toHaveBeenCalledTimes(3));
  expect(aApi.obterStands).not.toHaveBeenCalled();
});
test("a preferência guarda-se logo e explica o que muda", async () => {
  aApi.obterPreferencias.mockResolvedValue({ stands: "perguntar", resumo: null }); aApi.mudarPreferencias.mockResolvedValue({ stands: "nunca", resumo: null });
  mostrar(<Preferencias />); fireEvent.click(await screen.findByRole("radio", { name: "Nunca" }));
  expect(await screen.findByText("Preferência guardada.")).toBeInTheDocument(); expect(aApi.mudarPreferencias.mock.calls[0][0]).toEqual({ stands: "nunca" }); expect(screen.getByText(/deixa de aparecer nos resultados/)).toBeInTheDocument();
});
test("os textos dizem a distância e a loja recebe o contacto", () => {
  expect(localDe(A)).toBe("Porto, no seu concelho"); expect(localDe(B).replace("\u00a0", " ")).toBe("Gaia, a cerca de 6 km"); expect(textoEnviados([A, B])).toBeNull();
  expect(dadosQueSeguem(conta("particular"), ENTRADA).map((l) => l.rotulo)).toEqual(["Nome", "Email", "Concelho", "Carro", "Quer"]);
  const aviso = montarAviso({ id: 1, tipo: "pedido-cliente", pessoa: "Ana Silva", loja: "Auto Norte", criadaEm: "2026-12-28T10:00:00Z", lida: false, dados: { carro: "Renault Clio de 2018", operacao: "comprar", concelho: "Porto", contacto: "ana@exemplo.pt", semelhante: null } } satisfies Notificacao, new Date("2026-12-28T11:00:00Z"));
  expect(aviso).toMatchObject({ sinal: "obrigacao", titulo: "Pedido de um cliente", texto: "Ana Silva, de Porto, quer comprar Renault Clio de 2018. Responder para ana@exemplo.pt.", href: "mailto:ana@exemplo.pt" });
});
