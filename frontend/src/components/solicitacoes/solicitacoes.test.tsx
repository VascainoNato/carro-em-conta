import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Preferencias } from "@/components/conta/Preferencias";
import { MinhasSolicitacoes } from "@/components/solicitacoes/MinhasSolicitacoes";
import { Consultas } from "@/app/painel/consultas/consultas";
import { ConsultasRecentes } from "@/components/consultas/HistoricoConsultas";
import { PedidosPainel } from "@/components/solicitacoes/PedidosPainel";
import { MeusPedidos } from "@/components/solicitacoes/MeusPedidos";
import { PedidoFeito, PedirPropostas } from "@/components/solicitacoes/PedirPropostas";
import { montarAviso } from "@/lib/notificacoes";
import * as contas from "@/services/conta.service";
import * as preferencias from "@/services/preferencias.service";
import * as consultas from "@/services/consulta.service";
import * as api from "@/services/solicitacao.service";
import { reporSolicitacoes } from "@/stores/solicitacao.store";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { Conta } from "@/types/conta.types";
import type { Notificacao } from "@/types/notificacao.types";
import type { QuadroPedidos, RespostaStand, Solicitacao } from "@/types/solicitacao.types";

let procura = "";
const irPara = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: irPara }), useSearchParams: () => new URLSearchParams(procura) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/preferencias.service"); jest.mock("@/services/solicitacao.service"); jest.mock("@/services/consulta.service"); jest.mock("@/services/partilha.service");
const aApi = jest.mocked(api), asContas = jest.mocked(contas), asPreferencias = jest.mocked(preferencias);
const conta = (permissoes: string[] = ["solicitacoes:fazer"]) => ({ id: "c1", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "particular", stand: null, loja: null, permissoes, morada: { rua: "Rua Secreta", codigoPostal: "4050-262", localidade: "Porto", concelho: { codigo: "1312", nome: "Porto", distrito: "Porto" } } }) as unknown as Conta;
const ENTRADA = { operacao: "vender", marca: "Renault", modelo: "clio", ano: 2018, km: 90_000, combustivel: null, caixa: null, preco: 8765, reparacao: 0 } as EntradaAvaliacao;
const PEDIDO: Solicitacao = { id: "s1", consulta: "x", numero: "TA-1", operacao: "vender", carro: { marca: "Renault", modelo: "clio", ano: 2018, anoMin: null, anoMax: null, km: 90_000, kmMin: null, kmMax: null, combustivel: null, caixa: null }, prazo: "1-mes", zonas: ["Porto"], estado: "aberta", criadaEm: "2026-12-28T10:00:00Z", mudouEm: "2026-12-28T10:00:00Z", stands: 2, respostas: [], perguntar: false };
const OPCOES = { pode: true, faltaIntencao: false, zona: "Porto", zonas: ["Braga", "Faro", "Porto"], prazo: "1-mes" as const, solicitacao: null };
const mostrar = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);
const lista = (...itens: Solicitacao[]) => aApi.listarSolicitacoes.mockResolvedValue({ itens, total: itens.length, paginas: 1 });

beforeEach(() => { jest.clearAllMocks(); reporSolicitacoes(); procura = ""; asContas.obterConta.mockResolvedValue(conta()); aApi.obterOpcoes.mockResolvedValue(OPCOES); aApi.obterAlcance.mockResolvedValue({ stands: 2 }); });
const abrir = async () => { mostrar(<><PedirPropostas consulta="x" entrada={ENTRADA} /><PedidoFeito consulta="x" /></>); fireEvent.click(await screen.findByRole("button", { name: "Pedir propostas a stands" })); return within(await screen.findByRole("dialog")); };

test("a janela separa o que todos veem do que só segue a quem aceitar, sem preços nem morada", async () => {
  const janela = await abrir(); expect(await janela.findByText("Chega hoje a 2 stands.")).toBeInTheDocument();
  for (const t of ["Renault Clio de 2018, 90.000 km", "Vender, até 1 mês", "Ana Silva", "ana@exemplo.pt"]) expect(janela.getByText((x) => x.replace(/\u00a0/g, " ") === t)).toBeInTheDocument();
  expect(janela.queryByText(/8\.765|Rua Secreta/)).toBeNull();
});
test("sem autorizar não se envia, e mudar a zona pede outra autorização", async () => {
  aApi.pedirPropostas.mockResolvedValue(PEDIDO); const janela = await abrir(), enviar = janela.getByRole("button", { name: "Enviar o pedido" }), autorizo = janela.getByRole("checkbox", { name: /^Autorizo/ });
  expect(enviar).toBeDisabled(); fireEvent.click(autorizo); expect(enviar).toBeEnabled();
  fireEvent.click(janela.getByRole("radio", { name: "Escolher distritos" })); expect(autorizo).not.toBeChecked(); expect(janela.getByText("Escolha pelo menos um distrito.")).toBeInTheDocument();
  fireEvent.click(autorizo); expect(enviar).toBeDisabled(); fireEvent.click(janela.getByRole("checkbox", { name: "Faro" })); fireEvent.click(janela.getByRole("checkbox", { name: "Braga" })); fireEvent.click(autorizo);
  aApi.obterOpcoes.mockResolvedValue({ ...OPCOES, solicitacao: PEDIDO }); fireEvent.click(enviar);
  await waitFor(() => expect(aApi.pedirPropostas.mock.calls[0][0]).toEqual({ consulta: "x", zonas: ["Faro", "Braga"] }));
  expect(await screen.findByRole("link", { name: "Ver a solicitação" })).toHaveAttribute("href", "/painel/mercado?ver=solicitacoes&pedido=s1"); await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
test("se o envio falhar, a janela fica aberta e diz porquê", async () => {
  aApi.pedirPropostas.mockRejectedValue(new Error("Já tem uma solicitação para este veículo.")); const janela = await abrir();
  fireEvent.click(janela.getByRole("radio", { name: "Portugal inteiro" })); fireEvent.click(janela.getByRole("checkbox", { name: /^Autorizo/ })); fireEvent.click(janela.getByRole("button", { name: "Enviar o pedido" }));
  expect(await janela.findByRole("alert")).toHaveTextContent("Já tem uma solicitação"); expect(aApi.pedirPropostas.mock.calls[0][0].zonas).toBeNull();
});
test("sem modelo escolhido também se pede, e a janela diz que os stands o sabem", async () => {
  mostrar(<PedirPropostas consulta="x" entrada={{ ...ENTRADA, modelo: null }} />); fireEvent.click(await screen.findByRole("button", { name: "Pedir propostas a stands" }));
  const janela = within(await screen.findByRole("dialog")); expect(janela.getByText(/^Renault \(todos os modelos\) de 2018/)).toBeInTheDocument(); expect(janela.getByText(/^O modelo está por escolher/)).toBeInTheDocument(); expect(janela.getByRole("button", { name: "Enviar o pedido" })).toBeInTheDocument();
});
test("se faltar dizer o que pretende, a janela pergunta-o antes de tudo", async () => {
  aApi.obterOpcoes.mockResolvedValue({ ...OPCOES, pode: false, faltaIntencao: true }); const janela = await abrir();
  expect(janela.getByText("Falta dizer o que pretende e quando.")).toBeInTheDocument(); expect(janela.queryByRole("button", { name: "Enviar o pedido" })).toBeNull();
});
test("não aparece quando não se pode pedir ou numa conta de loja", async () => {
  aApi.obterOpcoes.mockResolvedValue({ ...OPCOES, pode: false }); const { container, unmount } = mostrar(<PedirPropostas consulta="x" entrada={ENTRADA} />);
  await waitFor(() => expect(aApi.obterOpcoes).toHaveBeenCalled()); expect(container).toBeEmptyDOMElement(); unmount(); aApi.obterOpcoes.mockClear();
  asContas.obterConta.mockResolvedValue(conta([])); mostrar(<PedirPropostas consulta="x" entrada={ENTRADA} />);
  await waitFor(() => expect(asContas.obterConta).toHaveBeenCalledTimes(2)); expect(aApi.obterOpcoes).not.toHaveBeenCalled();
});
test("o histórico diz a quantos chegou e em que estado está; pausar é logo, encerrar pede confirmação", async () => {
  lista(PEDIDO, { ...PEDIDO, id: "s2", estado: "encerrada", stands: 0, zonas: null }); mostrar(<MinhasSolicitacoes />);
  expect(await screen.findByText("Chegou a 2 stands")).toBeInTheDocument(); expect(screen.getByText("Ainda sem stands na zona")).toBeInTheDocument(); expect(screen.getByText("Portugal inteiro")).toBeInTheDocument();
  const [aberta, encerrada] = screen.getAllByRole("button", { name: /^Ações para a solicitação/ });
  fireEvent.click(encerrada); expect((await screen.findAllByRole("menuitem")).map((x) => x.textContent)).toEqual(["Ver a consulta", "Ver no quadro"]); fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" }); await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  aApi.mudarSolicitacao.mockResolvedValue({ ...PEDIDO, estado: "pausada" }); fireEvent.click(aberta); fireEvent.click(await screen.findByRole("menuitem", { name: "Pausar" }));
  expect(await screen.findByText(/^Solicitação pausada/)).toBeInTheDocument(); expect(aApi.mudarSolicitacao.mock.calls[0][0]).toEqual({ id: "s1", estado: "pausada" });
  fireEvent.click(aberta); fireEvent.click(await screen.findByRole("menuitem", { name: "Encerrar" })); const janela = within(await screen.findByRole("dialog", { name: "Encerrar a solicitação?" })); expect(aApi.mudarSolicitacao).toHaveBeenCalledTimes(1);
  fireEvent.click(janela.getByRole("button", { name: "Encerrar" })); await waitFor(() => expect(aApi.mudarSolicitacao.mock.calls[1][0]).toEqual({ id: "s1", estado: "encerrada" })); await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
test("ao fim de muito tempo pergunta se ainda há interesse", async () => {
  lista({ ...PEDIDO, perguntar: true }); aApi.manterSolicitacao.mockResolvedValue(PEDIDO); mostrar(<MinhasSolicitacoes />);
  fireEvent.click(await screen.findByRole("button", { name: "Ainda tenho interesse" })); expect(await screen.findByText("A solicitação continua aberta.")).toBeInTheDocument(); expect(aApi.manterSolicitacao.mock.calls[0][0]).toBe("s1");
});
test("sem pedidos, a única ação é fazer uma consulta", async () => {
  lista(); mostrar(<MinhasSolicitacoes />); expect(await screen.findByText(/Ainda não pediu propostas/)).toBeInTheDocument(); expect(await screen.findByRole("button", { name: "Nova consulta" })).toBeInTheDocument(); expect(screen.getAllByRole("button")).toHaveLength(1); expect(screen.queryByRole("link")).toBeNull();
});
test("os filtros vêm do endereço, vão para o servidor e, quando escondem tudo, podem tirar-se", async () => {
  procura = "ver=solicitacoes&estado=pausada&dataMin=2026-12-01&operacao=trocar"; lista(); window.history.replaceState(null, "", `/painel/mercado?${procura}`); mostrar(<MinhasSolicitacoes />);
  expect(await screen.findByText("Nenhuma solicitação com estes filtros")).toBeInTheDocument(); expect(aApi.listarSolicitacoes.mock.calls[0][0]).toEqual({ estado: "pausada", dataMin: "2026-12-01", pagina: 1, porPagina: 10 });
  expect(screen.getByText("Situação: pausadas")).toBeInTheDocument(); expect(screen.getByText("Data do pedido: a partir de 01/12/2026")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Filtros/ })); fireEvent.change(screen.getByLabelText("Compra ou venda"), { target: { value: "vender" } }); fireEvent.change(screen.getByLabelText("Até"), { target: { value: "2026-11-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" })); expect(await screen.findByText("Tem de ser igual ou maior do que o primeiro.")).toBeInTheDocument(); expect(window.location.search).not.toContain("vender");
  fireEvent.change(screen.getByLabelText("Até"), { target: { value: "2026-12-31" } }); fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  await waitFor(() => expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual({ ver: "solicitacoes", estado: "pausada", operacao: "vender", dataMin: "2026-12-01", dataMax: "2026-12-31" }));
  fireEvent.click(screen.getByRole("button", { name: "Ver todas" })); expect(window.location.search).toBe("?ver=solicitacoes"); window.history.replaceState(null, "", "/");
});
test("as preferências: o particular escolhe se quer a opção, e a loja se quer os emails", async () => {
  asPreferencias.obterPreferencias.mockResolvedValue({ stands: "perguntar", resumo: null, pedidos: null }); asPreferencias.mudarPreferencias.mockResolvedValue({ stands: "nunca", resumo: null, pedidos: null });
  const { unmount } = mostrar(<Preferencias />); fireEvent.click(await screen.findByRole("radio", { name: "Nunca" })); expect(await screen.findByText("Preferência guardada.")).toBeInTheDocument(); expect(screen.queryByRole("radio", { name: "Sempre" })).toBeNull(); unmount();
  asPreferencias.obterPreferencias.mockResolvedValue({ stands: null, resumo: null, pedidos: true }); mostrar(<Preferencias />); fireEvent.click(await screen.findByText("Emails de pedidos de clientes")); await waitFor(() => expect(asPreferencias.mudarPreferencias).toHaveBeenLastCalledWith({ pedidos: false }, expect.anything()));
});
test("o aviso da loja não diz de quem é o pedido", () => {
  const aviso = montarAviso({ id: 1, tipo: "solicitacao-nova", pessoa: null, loja: "Auto Norte", criadaEm: "2026-12-28T10:00:00Z", lida: false, dados: { solicitacao: "s1", carro: "Renault Clio de 2018", marca: "Renault", operacao: "vender", concelho: "Porto", prazo: "1-mes" } } satisfies Notificacao, new Date("2026-12-28T11:00:00Z"));
  expect(aviso).toMatchObject({ sinal: "obrigacao", titulo: "Solicitação nova", texto: "Um particular, de Porto, iniciou uma solicitação de venda: Renault Clio de 2018. Até 1 mês.", href: "/painel/mercado?ver=solicitacoes&pedido=s1" });
});

test("cada stand que aceitou mostra a fase e, se a enviou, a proposta", async () => {
  lista({ ...PEDIDO, respostas: [{ id: "a1", stand: "Auto Norte", concelho: "Braga", fase: "proposta", desde: "2026-12-28T12:00:00Z", proposta: { codigo: "abc", precoDe: null, preco: 8500, validaAte: "2027-01-10" }, conversa: null }, { id: "a2", stand: "Auto Sul", concelho: "Faro", fase: "avaliar", desde: "2026-12-28T12:00:00Z", proposta: null, conversa: null }] });
  mostrar(<MinhasSolicitacoes />); const l = within(await screen.findByRole("list", { name: "Stands que responderam" }));
  expect(l.getByText("Enviou uma proposta")).toBeInTheDocument(); expect(l.getByText(/8\D?500/)).toBeInTheDocument(); expect(l.getByRole("link", { name: "Ver a proposta" })).toHaveAttribute("href", "/proposta/abc"); expect(l.getByText("Está a avaliar")).toBeInTheDocument(); expect(l.getAllByRole("button").map((b) => b.textContent)).toEqual(["Falar com o stand", "Não tenho interesse"]); expect(l.getAllByRole("link")).toHaveLength(1);
});

describe("os meus pedidos", () => {
  const SEM = { ...PEDIDO, respostas: undefined }, r = (fase: RespostaStand["fase"], resto: Partial<RespostaStand> = {}): RespostaStand => ({ id: "a1", stand: "Auto Norte", concelho: "Braga", fase, desde: "2026-12-28T12:00:00Z", proposta: { codigo: "abc", precoDe: null, preco: 8500, validaAte: "2027-01-10" }, conversa: null, ...resto });
  const quadro = (coluna: string, resposta: RespostaStand | null, solicitacao = SEM): QuadroPedidos => ({ colunas: (["espera", "avaliacao", "proposta", "conversa", "terminados"] as const).map((id) => ({ id, cartoes: id === coluna ? [{ id: resposta?.id ?? "s1", solicitacao, resposta, desde: "2026-12-28T12:00:00Z" }] : [] })) });
  beforeEach(() => irPara.mockClear());
  const nosPontos = async (acao: string) => { fireEvent.click(await screen.findByRole("button", { name: /^Ações para / })); return screen.findByRole("menuitem", { name: acao }); };
  const responder = async (acao: string, janela: RegExp, confirmar: string) => { fireEvent.click(await nosPontos(acao)); const j = within(await screen.findByRole("dialog", { name: janela })); expect(aApi.responderAoStand).not.toHaveBeenCalled(); return { j, enviar: () => fireEvent.click(j.getByRole("button", { name: confirmar })) }; };

  test("falar com o stand avisa que não é aceitar o preço, e abre a conversa", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("proposta", r("proposta"))); aApi.responderAoStand.mockResolvedValue({ ...PEDIDO, respostas: [r("conversa", { conversa: "v1" })] }); mostrar(<MeusPedidos />);
    const { j, enviar } = await responder("Falar com o stand", /Falar com Auto Norte/, "Enviar e abrir o chat"); expect(j.getByText(/não é aceitar o preço/)).toBeInTheDocument(); enviar();
    await waitFor(() => expect(irPara).toHaveBeenCalledWith("/painel/chat?conversa=v1")); expect(aApi.responderAoStand.mock.calls[0][0]).toMatchObject({ solicitacao: "s1", atendimento: "a1", resposta: "falar" });
  });
  test("ao confirmar o negócio, pergunta se quer encerrar aos outros stands", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("conversa", r("confirmar", { conversa: "v1" }))); aApi.responderAoStand.mockResolvedValue({ ...PEDIDO, respostas: [r("feito", { conversa: "v1" })] }); mostrar(<MeusPedidos />);
    expect(await screen.findByRole("link", { name: "Renault Clio de 2018" })).toHaveAttribute("href", "/painel/chat?conversa=v1"); expect(screen.getByText("Falta confirmar o negócio")).toBeInTheDocument(); (await responder("Confirmar o negócio", /Fez negócio/, "Confirmar o negócio")).enviar();
    const outros = within(await screen.findByRole("dialog", { name: "Quer encerrar a solicitação aos outros stands?" })); expect(aApi.mudarSolicitacao).not.toHaveBeenCalled(); expect(outros.getByRole("button", { name: "Manter aberta" })).toBeInTheDocument();
    aApi.mudarSolicitacao.mockResolvedValue({ ...PEDIDO, estado: "encerrada" }); fireEvent.click(outros.getByRole("button", { name: "Encerrar" })); await waitFor(() => expect(aApi.mudarSolicitacao.mock.calls[0][0]).toEqual({ id: "s1", estado: "encerrada" }));
  });
  test("se o stand mudou de fase entretanto, a janela diz porquê", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("proposta", r("proposta"))); aApi.responderAoStand.mockRejectedValue(new Error("O stand mudou de fase entretanto.")); mostrar(<MeusPedidos />);
    const { j, enviar } = await responder("Não tenho interesse", /Não tem interesse/, "Não tenho interesse"); enviar(); expect(await j.findByRole("alert")).toHaveTextContent("mudou de fase");
  });
  test("um pedido encerrado já não tem nada a responder, e sem pedidos diz como começar", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("terminados", r("proposta"), { ...SEM, estado: "encerrada" })); const { unmount } = mostrar(<MeusPedidos />);
    expect(await screen.findByText("Encerrada")).toBeInTheDocument(); await nosPontos("Ver a proposta"); expect(screen.getAllByRole("menuitem").map((x) => x.textContent)).toEqual(["Ver a proposta", "Ver a consulta", "Ver a solicitação"]); unmount();
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("", null)); mostrar(<MeusPedidos />); expect(await screen.findByText(/Ainda não pediu propostas/)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["À espera de stands0", "Em avaliação0", "Proposta recebida0", "Em conversa0", "Terminados0"]); expect(screen.getByRole("link", { name: "Ver as consultas" })).toHaveAttribute("href", "/painel/consultas");
  });
  test("os filtros vão para o servidor, e quando escondem tudo podem tirar-se", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("", null)); mostrar(<MeusPedidos />); await screen.findByText(/Ainda não pediu propostas/); expect(aApi.obterQuadroPedidos.mock.lastCall![0]).toEqual({ operacao: "", dias: "" });
    fireEvent.change(screen.getByLabelText("Comprar ou vender"), { target: { value: "vender" } }); fireEvent.change(screen.getByLabelText("Período em que fez o pedido"), { target: { value: "30" } });
    await waitFor(() => expect(aApi.obterQuadroPedidos.mock.lastCall![0]).toEqual({ operacao: "vender", dias: "30" })); fireEvent.click(await screen.findByRole("button", { name: "Limpar filtros" })); expect(screen.getByLabelText("Comprar ou vender")).toHaveValue("");
  });

  test("no painel vêm primeiro as propostas por responder, e cada linha abre o pedido no separador", async () => {
    const q = quadro("proposta", r("proposta")); q.colunas[0].cartoes = [{ id: "s2", solicitacao: { ...SEM, id: "s2" }, resposta: null, desde: "2026-12-28T12:00:00Z" }]; q.colunas[4].cartoes = [{ id: "s3", solicitacao: { ...SEM, id: "s3", estado: "encerrada" }, resposta: null, desde: "2026-12-28T12:00:00Z" }];
    aApi.obterQuadroPedidos.mockResolvedValue(q); mostrar(<PedidosPainel />);
    expect(await screen.findByRole("link", { name: "Ver todos (2)" })).toHaveAttribute("href", "/painel/consultas?aba=pedidos");
    expect(screen.getAllByRole("link", { name: "Renault Clio de 2018" }).map((l) => l.getAttribute("href"))).toEqual(["/painel/consultas?aba=pedidos&pedido=s1", "/painel/consultas?aba=pedidos&pedido=s2"]);
    expect(screen.getByText("Enviou uma proposta")).toBeInTheDocument(); expect(screen.getByText("Chegou a 2 stands")).toBeInTheDocument();
  });
  test("sem pedidos, o painel explica como se faz, mas só a quem os pode e quer fazer", async () => {
    aApi.obterQuadroPedidos.mockResolvedValue(quadro("", null)); asPreferencias.obterPreferencias.mockResolvedValue({ stands: "perguntar", resumo: null, pedidos: null }); const { unmount } = mostrar(<PedidosPainel />);
    expect(await screen.findByText("Ainda não pediu propostas")).toBeInTheDocument(); expect(screen.getAllByRole("listitem")).toHaveLength(3); unmount();
    asPreferencias.obterPreferencias.mockClear(); asPreferencias.obterPreferencias.mockResolvedValue({ stands: null, resumo: null, pedidos: null }); const { container } = mostrar(<PedidosPainel />);
    await waitFor(() => expect(asPreferencias.obterPreferencias).toHaveBeenCalled()); expect(container).toBeEmptyDOMElement();
  });
  test("no painel sem consultas não se volta a perguntar se vai comprar ou vender", async () => {
    jest.mocked(consultas).obterConsultas.mockResolvedValue({ itens: [], total: 0, paginas: 1 }); mostrar(<ConsultasRecentes />);
    expect(await screen.findByText("Ainda não consultou nenhum veículo")).toBeInTheDocument(); expect(screen.queryByRole("radio")).toBeNull(); expect(screen.queryByRole("link")).toBeNull();
  });
  test("os pedidos são um separador das consultas, que uma conta de loja não tem", async () => {
    procura = "aba=pedidos"; aApi.obterQuadroPedidos.mockResolvedValue(quadro("proposta", r("proposta"))); const { unmount } = mostrar(<Consultas />);
    expect(await screen.findByRole("heading", { name: "Os meus pedidos", level: 1 })).toBeInTheDocument(); expect(screen.getByRole("radio", { name: "Os meus pedidos" })).toBeChecked(); unmount();
    asContas.obterConta.mockResolvedValue(conta([])); mostrar(<Consultas />);
    expect(await screen.findByRole("heading", { name: "Consultas", level: 1 })).toBeInTheDocument(); expect(screen.queryByRole("radio", { name: "Os meus pedidos" })).toBeNull();
  });
});
