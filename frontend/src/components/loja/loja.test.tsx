import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { paginasDoPainel } from "@/components/menu/paginas";
import { aplicarEvento, aplicarMensagem } from "@/hooks/useLigacaoChat";
import { criarCliente } from "@/hooks/useErro";
import { ErroHttp } from "@/lib/http";
import * as chat from "@/services/chat.service";
import * as consultas from "@/services/consulta.service";
import * as contas from "@/services/conta.service";
import * as loja from "@/services/loja.service";
import { guardarEnvio, limparChat, useChatStore } from "@/stores/chat.store";
import type { Conversa, Mensagem, Pessoa } from "@/types/chat.types";
import type { Conta } from "@/types/conta.types";
import type { Colaborador } from "@/types/loja.types";
import { EnviarParaChat } from "@/components/partilha/EnviarParaChat";
import { AceitarConvite } from "@/app/convite/convite";
import { Chat } from "@/app/painel/chat/chat";
import { Colaboradores } from "@/app/painel/colaboradores/colaboradores";
import { EditarConta } from "@/app/painel/conta/editar";

let procura = "";
jest.mock("next/navigation", () => ({ usePathname: () => "/painel/chat", useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams(procura) }));
jest.mock("@/services/chat.service"); jest.mock("@/services/consulta.service"); jest.mock("@/services/conta.service"); jest.mock("@/services/loja.service");
const aChat = jest.mocked(chat), aLoja = jest.mocked(loja), aContas = jest.mocked(contas);

const BASE = { id: "eu", nome: "Rui Costa", email: "rui@exemplo.pt", criadaEm: "2026-01-01T00:00:00Z", morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } } };
const L = { id: "l1", nome: "Auto Silva" };
const PARTICULAR: Conta = { ...BASE, tipo: "particular", stand: null, loja: null, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo", "chat:conversar", "solicitacoes:fazer"] };
const VENDEDOR: Conta = { ...BASE, tipo: "vendedor", stand: null, loja: L, permissoes: ["consultas:proprias", "conta:editar", "chat:usar", "chat:conversar", "processos:usar"] };
const LOJISTA: Conta = { ...BASE, tipo: "lojista", stand: { nome: "Auto Silva", nif: "501964843", verificado: false }, loja: L, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo", "loja:editar", "colaboradores:gerir", "colaboradores:funcoes", "consultas:loja", "chat:usar", "chat:conversar", "chat:grupos", "processos:usar", "processos:decidir"] };
const GERENTE: Conta = { ...VENDEDOR, tipo: "gerente", permissoes: ["consultas:proprias", "conta:editar", "chat:usar", "chat:conversar", "chat:grupos", "colaboradores:gerir", "consultas:loja", "processos:usar", "processos:decidir"] };
const PESSOAS: Pessoa[] = [{ id: "eu", nome: "Rui Costa", funcao: "lojista", suspensa: false, ligada: true }, { id: "ana", nome: "Ana Silva", funcao: "vendedor", suspensa: false, ligada: false }];
const m = (id: number, autor: string, texto: string): Mensagem => ({ id, conversa: "c1", chave: `k${id}`, autor, texto, criadaEm: new Date().toISOString(), apagada: false, anexo: null, consulta: null, proposta: null });
const CONVERSA: Conversa = { id: "c1", tipo: "direta", nome: null, cliente: null, participantes: [{ id: "eu", lida: 0 }, { id: "ana", lida: 0 }], porLer: 1, ultima: m(1, "ana", "Bom dia") };

const montar = (ecra: React.ReactNode) => { const cliente = criarCliente(); render(<QueryClientProvider client={cliente}>{ecra}</QueryClientProvider>); return cliente; };
beforeEach(() => {
  jest.resetAllMocks(); limparChat(); procura = "";
  Object.defineProperty(globalThis.crypto, "randomUUID", { value: () => "chave", configurable: true });
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() });
  aChat.obterPessoas.mockResolvedValue(PESSOAS); aChat.obterConversas.mockResolvedValue([CONVERSA]); aChat.marcarLida.mockResolvedValue(null);
  aChat.obterMensagens.mockResolvedValue({ mensagens: [m(1, "ana", "Bom dia")], haMais: false });
  jest.mocked(consultas).obterConsultas.mockResolvedValue({ itens: [], total: 0, paginas: 1 });
});

test("cada função só vê no menu o que pode usar", () => {
  const daLoja = (c: Conta) => paginasDoPainel(c, "/painel").find((g) => g.nome === "Loja")?.paginas.map((p) => p.nome);
  expect(daLoja(PARTICULAR)).toBeUndefined();
  expect(paginasDoPainel(PARTICULAR, "/painel")[0].paginas.map((p) => p.nome)).toEqual(["Painel", "Consultas", "Mercado", "Chat"]);
  expect(daLoja(VENDEDOR)).toEqual(["Quadro", "Chat"]);
  expect(daLoja(GERENTE)).toEqual(["Quadro", "Colaboradores", "Chat"]);
  expect(daLoja(LOJISTA)).toEqual(["Quadro", "Colaboradores", "Chat"]);
  expect(paginasDoPainel(VENDEDOR, "/painel").flatMap((g) => g.paginas).some((p) => p.href === "/comprar/profissional")).toBe(true);
});

describe("colaboradores", () => {
  const pessoa = (id: string, nome: string, funcao: Colaborador["funcao"]): Colaborador => ({ id, nome, email: `${id}@exemplo.pt`, funcao, suspenso: false, desde: BASE.criadaEm, consultas: 1, limiteCompra: null });
  const EQUIPA = { colaboradores: [pessoa("dono", "Dora Dona", "lojista"), pessoa("eu", "Rui Costa", "gerente"), pessoa("gil", "Gil Gerente", "gerente"), pessoa("ana", "Ana Silva", "vendedor")], convites: [{ id: "c1", email: "chefe@exemplo.pt", funcao: "gerente" as const, enviadoEm: BASE.criadaEm, expiraEm: BASE.criadaEm, expirado: false }] };
  const acoesDe = async (nome: string) => {
    fireEvent.click(await screen.findByRole("button", { name: `Ações para ${nome}` }));
    const nomes = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    fireEvent.click(screen.getByRole("button", { name: `Ações para ${nome}` })); await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
    return nomes;
  };
  test("o gerente só gere vendedores, e só convida vendedores", async () => {
    aContas.obterConta.mockResolvedValue(GERENTE); aLoja.obterEquipa.mockResolvedValue(EQUIPA); aLoja.obterConsultasLoja.mockResolvedValue({ itens: [], total: 0, paginas: 1 });
    montar(<Colaboradores />);
    expect(await acoesDe("Ana Silva")).toEqual(["Enviar mensagem", "Ver consultas", "Limite de compra", "Suspender acesso"]);
    expect(await acoesDe("Gil Gerente")).toEqual(["Enviar mensagem", "Ver consultas"]);
    expect(await acoesDe("Dora Dona")).toEqual(["Enviar mensagem", "Ver consultas"]);
    expect(await acoesDe("Rui Costa")).toEqual(["Ver consultas"]);
    // Um convite para gerente é com o responsável.
    expect(screen.queryByRole("button", { name: "Ações para chefe@exemplo.pt" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Convidar vendedor" }));
    expect(within(await screen.findByRole("dialog", { name: "Convidar vendedor" })).queryByRole("radio")).toBeNull();
  });
  test("o responsável nomeia um gerente, depois de confirmar", async () => {
    aContas.obterConta.mockResolvedValue({ ...LOJISTA, id: "dono" }); aLoja.obterEquipa.mockResolvedValue(EQUIPA); aLoja.obterConsultasLoja.mockResolvedValue({ itens: [], total: 0, paginas: 1 }); aLoja.mudarFuncao.mockResolvedValue(null);
    montar(<Colaboradores />);
    expect(await acoesDe("Gil Gerente")).toEqual(["Enviar mensagem", "Ver consultas", "Passar a vendedor", "Limite de compra", "Suspender acesso"]);
    fireEvent.click(screen.getByRole("button", { name: "Ações para Ana Silva" })); fireEvent.click(await screen.findByRole("menuitem", { name: "Nomear gerente" }));
    expect(aLoja.mudarFuncao).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Nomear Ana Silva gerente?" })).getByRole("button", { name: "Nomear gerente" }));
    await waitFor(() => expect(aLoja.mudarFuncao).toHaveBeenCalledWith("ana", "gerente"));
    expect(await screen.findByText(/Função alterada para gerente/)).toBeInTheDocument();
  });
  test("o vendedor não vê a página nem chega a pedir os dados", async () => {
    aContas.obterConta.mockResolvedValue(VENDEDOR);
    montar(<Colaboradores />);
    expect(await screen.findByRole("heading", { name: "Não tem acesso a esta página" })).toBeInTheDocument();
    expect(aLoja.obterEquipa).not.toHaveBeenCalled();
  });
  test("o responsável convida e suspende, depois de confirmar", async () => {
    aContas.obterConta.mockResolvedValue(LOJISTA);
    aLoja.obterEquipa.mockResolvedValue({ colaboradores: [{ id: "eu", nome: "Rui Costa", email: "rui@exemplo.pt", funcao: "lojista", suspenso: false, desde: BASE.criadaEm, consultas: 3, limiteCompra: null }, { id: "ana", nome: "Ana Silva", email: "ana@exemplo.pt", funcao: "vendedor", suspenso: false, desde: BASE.criadaEm, consultas: 1, limiteCompra: null }], convites: [] });
    aLoja.obterConsultasLoja.mockResolvedValue({ itens: [], total: 0, paginas: 1 });
    aLoja.convidar.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Dados inválidos.", undefined, [{ campo: "email", mensagem: "Este email já tem conta." }]));
    aLoja.mudarAcesso.mockResolvedValue(null);
    montar(<Colaboradores />);
    fireEvent.click(await screen.findByRole("button", { name: "Convidar pessoa" }));
    const janela = within(await screen.findByRole("dialog"));
    fireEvent.click(janela.getByRole("button", { name: "Enviar convite" }));
    expect(aLoja.convidar).not.toHaveBeenCalled();
    fireEvent.change(janela.getByLabelText("Email da pessoa"), { target: { value: "Novo@exemplo.pt" } });
    fireEvent.click(janela.getByRole("radio", { name: "Gerente" }));
    fireEvent.click(janela.getByRole("button", { name: "Enviar convite" }));
    expect(await janela.findByText("Este email já tem conta.")).toBeInTheDocument();
    expect(aLoja.convidar.mock.calls[0][0]).toEqual({ email: "novo@exemplo.pt", funcao: "gerente" });
    fireEvent.click(janela.getByRole("button", { name: "Fechar" }));
    // O responsável não se pode suspender a si próprio.
    fireEvent.click(await screen.findByRole("button", { name: "Ações para Rui Costa" }));
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual(["Ver consultas"]);
    fireEvent.click(screen.getByRole("button", { name: "Ações para Rui Costa" }));
    await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
    fireEvent.click(await screen.findByRole("button", { name: "Ações para Ana Silva" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Suspender acesso" }));
    expect(aLoja.mudarAcesso).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Suspender Ana Silva?" })).getByRole("button", { name: "Suspender acesso" }));
    await waitFor(() => expect(aLoja.mudarAcesso).toHaveBeenCalledWith("ana", false));
  });
});

describe("editar conta", () => {
  test("o vendedor vê a loja e não pode mudar o tipo de conta", async () => {
    aContas.obterConta.mockResolvedValue(VENDEDOR);
    montar(<EditarConta />);
    expect(await screen.findByText("Auto Silva", { selector: "strong" })).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

describe("convite", () => {
  test("lê o token, tira-o do endereço e mostra o email sem o deixar mudar", async () => {
    window.history.replaceState(null, "", "/convite#segredo");
    aContas.obterConta.mockResolvedValue(null);
    aLoja.verConvite.mockResolvedValue({ loja: "Auto Silva", convidadoPor: "Rui Costa", email: "novo@exemplo.pt", funcao: "gerente", expiraEm: "" });
    montar(<AceitarConvite />);
    expect(await screen.findByRole("heading", { name: "Junte-se à loja Auto Silva" })).toBeInTheDocument();
    expect(aLoja.verConvite.mock.calls[0][0]).toBe("segredo");
    expect(window.location.hash).toBe("");
    expect(screen.getByText("novo@exemplo.pt")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
  });
});

describe("chat", () => {
  test("abre a conversa, marca como lida e envia", async () => {
    aContas.obterConta.mockResolvedValue(LOJISTA); procura = "conversa=c1";
    const cliente = montar(<Chat />);
    expect(await screen.findByText("Bom dia", { selector: "p" })).toBeInTheDocument();
    await waitFor(() => expect(aChat.marcarLida).toHaveBeenCalledWith("c1", 1));
    aChat.enviarMensagem.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "Não foi possível contactar o servidor.")).mockResolvedValue(m(2, "eu", "<b>Olá</b>"));
    const caixa = screen.getByRole("textbox", { name: "Mensagem" });
    fireEvent.change(caixa, { target: { value: "<b>Olá</b>" } });
    fireEvent.keyDown(caixa, { key: "Enter" });
    expect(caixa).toHaveValue("");
    fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    // O texto nunca é lido como HTML.
    expect(await screen.findByRole("button", { name: /Eliminar a mensagem/ })).toBeInTheDocument();
    expect(screen.getByText("<b>Olá</b>", { selector: "p" })).toBeInTheDocument();
    expect(aChat.enviarMensagem.mock.calls.map(([, x]) => x.chave)).toEqual(["chave", "chave"]);
    expect(useChatStore.getState().envios).toEqual([]);
    // A mesma mensagem volta pela ligação: não aparece duas vezes.
    act(() => { aplicarEvento(cliente, "eu", { tipo: "mensagem", mensagem: m(2, "eu", "<b>Olá</b>") }); aplicarEvento(cliente, "eu", { tipo: "mensagem", mensagem: m(3, "ana", "Chegou") }); aplicarEvento(cliente, "eu", { tipo: "escrever", conversa: "c1", pessoa: "ana" }); });
    expect(await screen.findByText("Chegou", { selector: "p" })).toBeInTheDocument();
    expect(screen.getAllByText("<b>Olá</b>", { selector: "p" })).toHaveLength(1);
    expect(screen.getAllByText("a escrever…").length).toBeGreaterThan(0);
  });
  test("as conversas vêm aos poucos, e ao procurar vêm todas", async () => {
    aContas.obterConta.mockResolvedValue(LOJISTA);
    aChat.obterConversas.mockImplementation(async ({ quantas }) => Array.from({ length: Math.min(70, quantas) }, (_, i) => ({ ...CONVERSA, id: `g${i}`, tipo: "grupo" as const, nome: `Grupo ${i}`, porLer: 0 })));
    montar(<Chat />);
    fireEvent.click(await screen.findByRole("button", { name: "Mostrar mais conversas" }));
    expect(await screen.findByText("Grupo 59")).toBeInTheDocument(); expect(screen.queryByText("Grupo 60")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Procurar uma conversa" }), { target: { value: "grupo 69" } });
    expect(await screen.findByText("Grupo 69")).toBeInTheDocument();
    expect([aChat.obterConversas.mock.calls.map(([p]) => p.quantas), screen.queryByRole("button", { name: "Mostrar mais conversas" })]).toEqual([[30, 60, 1000], null]);
  });
  test("o particular só vê as conversas com stands, sem a equipa nem conversas novas", async () => {
    const carro = { marca: "Renault", modelo: "clio", ano: 2018, anoMin: null, anoMax: null, km: null, kmMin: null, kmMax: null, combustivel: null, caixa: null };
    const comStand: Conversa = { ...CONVERSA, tipo: "cliente", cliente: { solicitacao: "s", stand: "Auto Norte", cliente: "Rui Costa", operacao: "vender", carro, fase: "recusada", aberta: false, pessoas: [{ id: "eu", nome: "Rui Costa", cliente: true }, { id: "ana", nome: "Ana Silva", cliente: false }] } };
    aContas.obterConta.mockResolvedValue(PARTICULAR); aChat.obterConversas.mockResolvedValue([comStand]); procura = "conversa=c1"; montar(<Chat />);
    expect(await screen.findByRole("heading", { name: "Auto Norte" })).toBeInTheDocument(); expect(await screen.findByText("Esta conversa terminou. Pode lê-la, mas não escrever.")).toBeInTheDocument(); expect(screen.queryByRole("textbox", { name: "Mensagem" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nova conversa" })).toBeNull(); expect(screen.getByRole("link", { name: "Ver o pedido" })).toHaveAttribute("href", "/painel/consultas?aba=pedidos&pedido=s"); expect(aChat.obterPessoas).not.toHaveBeenCalled();
  });
  test("a própria mensagem não aparece duas vezes se chegar pela ligação antes da resposta", () => {
    const cliente = criarCliente(); cliente.setQueryData(["chat", "eu", "mensagens", "c1"], { pages: [{ mensagens: [], haMais: false }], pageParams: [null] });
    guardarEnvio({ chave: "k9", conversa: "c1", texto: "Olá", anexo: null, anexoId: null, erro: null });
    aplicarEvento(cliente, "eu", { tipo: "mensagem", mensagem: m(9, "eu", "Olá") }); expect(useChatStore.getState().envios).toEqual([]);
    aplicarMensagem(cliente, "eu", m(9, "eu", "Olá")); expect(cliente.getQueryData<{ pages: { mensagens: Mensagem[] }[] }>(["chat", "eu", "mensagens", "c1"])!.pages[0].mensagens).toHaveLength(1);
  });
  test("partilha com os colegas que se marcam, um a um, e repete só os que falharam", async () => {
    const outro = { ...PESSOAS[1], id: "ze", nome: "Zé Lima", suspensa: false };
    aContas.obterConta.mockResolvedValue(VENDEDOR); aChat.obterPessoas.mockResolvedValue([...PESSOAS, outro]);
    aChat.abrirDireta.mockImplementation(async (p) => ({ id: `com-${p}` }));
    aChat.enviarConsulta.mockResolvedValueOnce(m(4, "eu", "")).mockRejectedValueOnce(new ErroHttp("SERVICO_INDISPONIVEL", "Sem PDF.")).mockResolvedValue(m(5, "eu", ""));
    montar(<EnviarParaChat consulta="consulta-1" comContas={false} />);
    // Ninguém vem marcado: nada segue para toda a gente por engano.
    const botao = await screen.findByRole("button", { name: "Enviar" });
    expect(botao).toBeDisabled(); expect(screen.queryByText("Toda a loja")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /Ana Silva/ })); fireEvent.click(screen.getByRole("checkbox", { name: /Zé Lima/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar a 2 pessoas" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível enviar a Zé Lima.");
    expect(screen.getByRole("link", { name: "Abrir a conversa" })).toHaveAttribute("href", "/painel/chat?conversa=com-ana");
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(screen.getAllByText("Enviado")).toHaveLength(2));
    const envio = { chave: "chave", consulta: "consulta-1", texto: "", comContas: false };
    expect(aChat.enviarConsulta.mock.calls).toEqual([["com-ana", envio], ["com-ze", envio], ["com-ze", envio]]);
  });
});
