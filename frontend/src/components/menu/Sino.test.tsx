import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Sino } from "@/components/menu/Sino";
import { criarCliente } from "@/hooks/useErro";
import { aplicarEvento } from "@/hooks/useLigacaoChat";
import * as contas from "@/services/conta.service";
import * as notificacoes from "@/services/notificacao.service";
import type { Conta } from "@/types/conta.types";
import type { Notificacao } from "@/types/notificacao.types";

jest.mock("next/navigation", () => ({ usePathname: () => "/painel", useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/services/conta.service"); jest.mock("@/services/notificacao.service"); jest.mock("@/services/chat.service");
const aContas = jest.mocked(contas), api = jest.mocked(notificacoes);

const CONTA = { id: "eu", nome: "Rui Costa", email: "rui@exemplo.pt", tipo: "lojista", stand: null, loja: { id: "l1", nome: "Auto Silva" }, permissoes: [], criadaEm: "", morada: { rua: "", codigoPostal: "", localidade: "", concelho: { codigo: "", nome: "", distrito: "" } } } satisfies Conta;
const aviso = (id: number, resto: Partial<Notificacao> = {}) => ({ id, tipo: "convite-aceite", dados: { funcao: "vendedor" }, pessoa: "Ana Silva", loja: "Auto Silva", criadaEm: new Date().toISOString(), lida: false, ...resto }) as Notificacao;
const montar = () => { const cliente = criarCliente(); render(<QueryClientProvider client={cliente}><Sino /></QueryClientProvider>); return cliente; };
beforeEach(() => { jest.resetAllMocks(); aContas.obterConta.mockResolvedValue(CONTA); api.marcarLidas.mockResolvedValue(null); });

test("sem sessão não há sino nem se pedem avisos", async () => {
  aContas.obterConta.mockResolvedValue(null); montar();
  await waitFor(() => expect(aContas.obterConta).toHaveBeenCalled());
  expect(screen.queryByRole("button")).toBeNull(); expect(api.obterNotificacoes).not.toHaveBeenCalled();
});
test("abrir marca até à mais recente, e as novas continuam assinaladas até fechar", async () => {
  api.obterNotificacoes.mockResolvedValue({ avisos: [aviso(7, { tipo: "funcao", dados: { funcao: "gerente" }, pessoa: "Dora" }), aviso(5), aviso(2, { lida: true })], porLer: 2 });
  montar();
  fireEvent.click(await screen.findByRole("button", { name: "Notificações: 2 por ler" }));
  expect((await screen.findAllByRole("link")).map((l) => l.getAttribute("href"))).toEqual(["/painel/colaboradores", "/painel/colaboradores", "/painel/colaboradores"]);
  expect(screen.getByText("Dora mudou a sua função na loja Auto Silva.")).toBeInTheDocument();
  await waitFor(() => expect(api.marcarLidas.mock.calls[0][0]).toBe(7));
  expect(await screen.findByRole("button", { name: "Notificações", hidden: true })).toBeInTheDocument();
  expect(screen.getAllByText("Por ler")).toHaveLength(2);
});
test("um aviso pela ligação pede a lista outra vez, e uma mudança de função pede também a conta", async () => {
  api.obterNotificacoes.mockResolvedValueOnce({ avisos: [], porLer: 0 }).mockResolvedValue({ avisos: [aviso(9)], porLer: 1 });
  const cliente = montar();
  await screen.findByRole("button", { name: "Notificações" });
  await waitFor(() => expect(api.obterNotificacoes).toHaveBeenCalledTimes(1));
  act(() => aplicarEvento(cliente, "eu", { tipo: "notificacao", assunto: "funcao" }));
  expect(await screen.findByRole("button", { name: "Notificações: 1 por ler" })).toBeInTheDocument();
  await waitFor(() => expect(aContas.obterConta).toHaveBeenCalledTimes(2));
});
test("sem avisos di-lo, e uma falha pode repetir-se", async () => {
  api.obterNotificacoes.mockRejectedValueOnce(new Error("Sem ligação.")).mockResolvedValue({ avisos: [], porLer: 0 });
  montar();
  fireEvent.click(await screen.findByRole("button", { name: "Notificações" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação.");
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Estrada livre.")).toBeInTheDocument();
});
test("cada aviso tem o seu sinal, e o sino só abana com um que chega com a página aberta", async () => {
  const c = { consulta: "c1", numero: "TA-1", carro: "MINI Cooper", caminho: "/x", mensagem: null }, decidida = (id: number, decisao: string) => aviso(id, { tipo: "avaliacao-decidida", dados: { ...c, decisao } } as Partial<Notificacao>);
  const antes = [decidida(5, "recusada"), decidida(4, "alteracoes"), decidida(3, "aprovada"), aviso(2)];
  api.obterNotificacoes.mockResolvedValueOnce({ avisos: antes, porLer: 4 }).mockResolvedValue({ avisos: [aviso(6, { tipo: "avaliacao-pedida", dados: c } as Partial<Notificacao>), ...antes], porLer: 5 });
  const cliente = montar(), botao = await screen.findByRole("button", { name: "Notificações: 4 por ler" });
  expect(botao.querySelector(".sinal-chegou")).toBeNull();
  act(() => aplicarEvento(cliente, "eu", { tipo: "notificacao", assunto: "avaliacao-pedida" }));
  await screen.findByRole("button", { name: "Notificações: 5 por ler" }); expect(botao.querySelector(".sinal-chegou")).not.toBeNull();
  fireEvent.click(botao);
  expect((await screen.findAllByRole("link")).map((l) => l.querySelector("[data-sinal]")?.getAttribute("data-sinal"))).toEqual(["obrigacao", "proibicao", "perigo", "livre", "informacao"]);
});
test("eliminar tira só aquele aviso, e limpar volta à estrada livre com a placa azul", async () => {
  const lista = [aviso(9), aviso(8, { pessoa: "Rui Mota" }), aviso(7, { pessoa: "Eva Sá" })];
  api.obterNotificacoes.mockResolvedValueOnce({ avisos: lista, porLer: 3 }).mockResolvedValueOnce({ avisos: [lista[0], lista[2]], porLer: 2 }).mockResolvedValue({ avisos: [], porLer: 0 });
  api.eliminarNotificacao.mockResolvedValue(null); api.limparNotificacoes.mockResolvedValue(null);
  montar();
  const botao = await screen.findByRole("button", { name: "Notificações: 3 por ler" }), amarela = () => botao.querySelector(".bg-sol") !== null;
  expect(amarela()).toBe(true); fireEvent.click(botao);
  fireEvent.click(await screen.findByRole("button", { name: /^Eliminar: .*Rui Mota/ }));
  await waitFor(() => expect(screen.getAllByRole("link")).toHaveLength(2)); expect(api.eliminarNotificacao.mock.calls[0][0]).toBe(8);
  expect(screen.getByRole("dialog")).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Limpar todas" }));
  expect(await screen.findByText("Estrada livre.")).toBeInTheDocument(); expect(api.limparNotificacoes.mock.calls[0][0]).toBe(9);
  expect(screen.queryByRole("button", { name: "Limpar todas" })).toBeNull(); expect(amarela()).toBe(false);
});
test("se não der para eliminar, o aviso volta e diz-se", async () => {
  api.obterNotificacoes.mockResolvedValue({ avisos: [aviso(9)], porLer: 1 }); api.eliminarNotificacao.mockRejectedValue(new Error("x"));
  montar(); fireEvent.click(await screen.findByRole("button", { name: /^Notificações/ })); fireEvent.click(await screen.findByRole("button", { name: /^Eliminar:/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível eliminar."); expect(await screen.findByRole("link")).toBeInTheDocument();
});
test("mensagens e mudanças no quadro dizem o que aconteceu e abrem no sítio certo", async () => {
  const c = { consulta: "c1", numero: "TA-1", carro: "MINI Cooper", caminho: "/x", mensagem: null }, mudou = (id: number, estado: string, passo: string | null) => aviso(id, { tipo: "processo-mudou", dados: { ...c, estado, passo } } as Partial<Notificacao>);
  const msg = (id: number, dados: object) => aviso(id, { tipo: "mensagem", dados: { conversa: "k1", nome: null, ...dados } } as Partial<Notificacao>);
  api.obterNotificacoes.mockResolvedValue({ avisos: [msg(6, { onde: "direta", total: 1 }), msg(5, { onde: "grupo", nome: "Vendas", total: 3 }), mudou(4, "feito", "Concluídas"), mudou(3, "perdido", "Concluídas"), mudou(2, "propria", "Na oficina")], porLer: 5 });
  montar(); fireEvent.click(await screen.findByRole("button", { name: "Notificações: 5 por ler" }));
  expect((await screen.findAllByRole("link")).map((l) => l.getAttribute("href"))).toEqual(["/painel/chat?conversa=k1", "/painel/chat?conversa=k1", "/x", "/x", "/x"]);
  for (const t of ["Mensagem nova", "De Ana Silva.", "3 mensagens novas", "No grupo Vendas. A última é de Ana Silva.", "Negócio feito", "Negócio perdido", "Ana Silva passou MINI Cooper para “Na oficina”."]) expect(screen.getByText(t)).toBeInTheDocument();
});
test("com a conversa aberta no ecrã, uma mensagem dela não acende o sino", async () => {
  api.obterNotificacoes.mockResolvedValue({ avisos: [], porLer: 0 }); const cliente = montar(); await waitFor(() => expect(api.obterNotificacoes).toHaveBeenCalledTimes(1));
  window.history.replaceState(null, "", "/painel/chat?conversa=k1");
  act(() => aplicarEvento(cliente, "eu", { tipo: "notificacao", assunto: "mensagem", conversa: "k1" })); expect(api.obterNotificacoes).toHaveBeenCalledTimes(1);
  act(() => aplicarEvento(cliente, "eu", { tipo: "notificacao", assunto: "mensagem", conversa: "k2" })); await waitFor(() => expect(api.obterNotificacoes).toHaveBeenCalledTimes(2));
  window.history.replaceState(null, "", "/");
});
