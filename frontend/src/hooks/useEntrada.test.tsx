import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor, type RenderHookResult } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/conta.service";
import type { Conta } from "@/types/conta.types";
import { limparCodigo } from "./useCodigo";
import { useConta } from "./useConta";
import { guardarEmail } from "@/stores/acesso.store";
import { guardarTentativa, querReenvio } from "@/stores/acesso.store";
import { TAPAR, usePartida } from "@/stores/partida.store";
import { nomeDe, SAIDA, useEntrada } from "./useEntrada";

const push = jest.fn();
let passo: string | null = null;
jest.mock("next/navigation", () => ({ usePathname: () => "/entrar", useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams(passo ? { passo } : {}) }));
jest.mock("@/services/conta.service");
const api = jest.mocked(servico);

const CONTA = { id: "1", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "particular", stand: null, loja: null, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo"], temSenha: true, criadaEm: "", morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" } } } satisfies Conta;
type Montado<T extends () => unknown> = RenderHookResult<ReturnType<T>, unknown> & { cliente: QueryClient };
const pedido = (entradaId: string) => ({ entradaId, expiraEmSegundos: 600, reenviarEmSegundos: 60 });

function montar(): Montado<typeof useEntrada>;
function montar<T extends () => unknown>(hook: T): Montado<T>;
function montar(hook: () => unknown = useEntrada) {
  const cliente = new QueryClient();
  const vista = renderHook(() => hook(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> });
  return { cliente, ...vista } as never;
}
/** Pede o código e passa ao ecrã dele, como faz o endereço no browser. */
async function chegarAoCodigo(v: Montado<typeof useEntrada>) {
  act(() => v.result.current.alterar(" Ana@exemplo.pt "));
  await act(async () => v.result.current.comCodigo());
  passo = new URLSearchParams(location.search).get("passo");
  v.rerender();
}

beforeEach(() => {
  jest.resetAllMocks();
  window.matchMedia = jest.fn().mockReturnValue({ matches: false }) as never;
  passo = null;
  window.history.replaceState(null, "", "/entrar");
  guardarEmail("");
  guardarTentativa(null);
  api.obterConta.mockResolvedValue(null);
  api.pedirCodigo.mockResolvedValue(pedido("um"));
  api.verificarConta.mockResolvedValue({ emailLivre: false, nifLivre: true });
});
afterEach(() => jest.useRealTimers());

test("a garagem acompanha o email e só pede o código com um válido", async () => {
  const v = montar(), { result } = v;
  expect([result.current.garagem, result.current.nome]).toEqual(["montra", "A sua garagem"]);
  act(() => result.current.alterar("ana@"));
  expect([result.current.garagem, result.current.nome]).toEqual(["a-escrever", "ana"]);
  act(() => result.current.comCodigo());
  expect([result.current.erro, result.current.falhas]).toEqual(["Escreva o email completo, por exemplo nome@exemplo.pt.", 1]);
  expect(api.pedirCodigo).not.toHaveBeenCalled();
  await chegarAoCodigo(v);
  expect(api.pedirCodigo.mock.calls[0][0]).toBe("ana@exemplo.pt");
  expect([result.current.passo, result.current.garagem]).toEqual(["codigo", "fechada"]);
  // O email não pode ficar no endereço.
  expect(location.href).not.toContain("ana");
});

test("ao sair do campo avisa se o email não serve, e um código incompleto também", async () => {
  const v = montar(), { result } = v;
  act(() => result.current.conferir());
  expect(result.current.erro).toBeUndefined();
  act(() => result.current.alterar("ana@"));
  act(() => result.current.conferir());
  expect([result.current.erro, result.current.falhas]).toEqual(["Escreva o email completo, por exemplo nome@exemplo.pt.", 0]);
  await chegarAoCodigo(v);
  await act(async () => result.current.codigo.escrever("123"));
  act(() => result.current.codigo.confirmar());
  expect([result.current.codigo.erro, result.current.codigo.falhas]).toEqual(["Escreva os 6 algarismos do código.", 1]);
  await act(async () => result.current.codigo.escrever("1234"));
  expect(result.current.codigo.erro).toBeNull();
  expect(api.abrirSessao).not.toHaveBeenCalled();
});

test("um email sem conta não pede código e diz porquê", async () => {
  api.verificarConta.mockResolvedValue({ emailLivre: true, nifLivre: true });
  const v = montar();
  await chegarAoCodigo(v);
  await waitFor(() => expect(v.result.current.erro).toMatch("Não há nenhuma conta com este email"));
  expect([v.result.current.passo, api.pedirCodigo.mock.calls.length]).toEqual(["email", 0]);
});

test("com o código certo, o carro sai e só depois muda de página", async () => {
  api.abrirSessao.mockResolvedValue(CONTA);
  const v = montar(), { result, cliente } = v;
  await chegarAoCodigo(v);
  const partida = renderHook(() => usePartida());
  jest.useFakeTimers();
  // Ao sexto algarismo confirma sozinho, mesmo colado com espaço.
  await act(async () => result.current.codigo.escrever("123 456"));
  await act(async () => jest.advanceTimersByTime(10));
  expect(api.abrirSessao).toHaveBeenCalledWith("um", "123456");
  expect([result.current.garagem, result.current.conta]).toEqual(["partiu", null]);
  expect(push).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(SAIDA));
  // O ecrã fecha-se com o nome da pessoa, e só com ele fechado se muda de página.
  expect(partida.result.current.placa).toBe("Ana");
  expect(push).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(TAPAR));
  expect(push).toHaveBeenCalledWith("/painel");
  expect(cliente.getQueryData(["conta"])).toEqual(CONTA);
});

test("sair da conta fecha a sessão e volta ao início", async () => {
  api.obterConta.mockResolvedValue(CONTA);
  const { result, cliente } = montar(useConta);
  await waitFor(() => expect(result.current.conta).toEqual(CONTA));
  await act(async () => result.current.sair());
  await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
  expect([api.fecharSessao.mock.calls.length, cliente.getQueryData(["conta"])]).toEqual([1, null]);
});

test("um código errado limpa as casas; uma falha de ligação deixa-as", async () => {
  api.abrirSessao.mockRejectedValueOnce(new ErroHttp("CODIGO_INVALIDO", "Código errado."));
  const v = montar(), { result } = v;
  await chegarAoCodigo(v);
  await act(async () => result.current.codigo.escrever("111111"));
  await waitFor(() => expect(result.current.codigo.erro).toBe("Código errado."));
  expect([result.current.codigo.codigo, result.current.codigo.falhas, result.current.garagem]).toEqual(["", 1, "fechada"]);
  api.abrirSessao.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "Sem ligação."));
  await act(async () => result.current.codigo.escrever("222222"));
  await waitFor(() => expect(result.current.codigo.erro).toBe("Sem ligação."));
  expect(result.current.codigo.codigo).toBe("222222");
});

test("só deixa reenviar no fim da contagem, e passa a usar o pedido novo", async () => {
  const v = montar(), { result } = v;
  await chegarAoCodigo(v);
  expect(result.current.codigo.faltam).toBe(60);
  await act(async () => result.current.codigo.reenviar());
  expect(api.pedirCodigo).toHaveBeenCalledTimes(1);
  const agora = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
  await waitFor(() => expect(result.current.codigo.faltam).toBe(0), { timeout: 2000 });
  api.pedirCodigo.mockResolvedValue(pedido("dois"));
  api.abrirSessao.mockResolvedValue(CONTA);
  await act(async () => result.current.codigo.reenviar());
  await waitFor(() => expect(result.current.codigo.aviso).toMatch(/código novo/));
  await act(async () => result.current.codigo.escrever("123456"));
  expect(api.abrirSessao).toHaveBeenCalledWith("dois", "123456");
  agora.mockRestore();
});

test("voltar atrás e avançar com o mesmo email não gasta outro código", async () => {
  const v = montar();
  await chegarAoCodigo(v);
  await chegarAoCodigo(v);
  expect(api.pedirCodigo).toHaveBeenCalledTimes(1);
});

test("um nome comprido é cortado para caber na matrícula, e o código fica só com algarismos", () => {
  expect(nomeDe("maria.antonieta@exemplo.pt")).toBe("maria.anton…");
  expect(limparCodigo(" 12-34 567 ")).toBe("123456");
});

test("ir a \"Não consigo entrar\" e voltar não perde o código, e pede outro se já passou a espera", async () => {
  const v = montar();
  await chegarAoCodigo(v);
  v.unmount();
  const volta = montar();
  expect(volta.result.current.passo).toBe("codigo");
  volta.unmount();
  const agora = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
  api.pedirCodigo.mockResolvedValue(pedido("dois"));
  querReenvio();
  const reenvio = montar();
  await waitFor(() => expect(reenvio.result.current.codigo.aviso).toMatch(/código novo/));
  expect(api.pedirCodigo).toHaveBeenCalledTimes(2);
  agora.mockRestore();
});

test("mostra as tentativas que restam e respeita a pausa que a API pede", async () => {
  const v = montar(), { result } = v;
  await chegarAoCodigo(v);
  api.abrirSessao.mockRejectedValueOnce(new ErroHttp("CODIGO_INVALIDO", "O código não está certo. Restam 3 tentativas.", "x", [], { tentativasRestantes: 3 }));
  await act(async () => result.current.codigo.escrever("111111"));
  await waitFor(() => expect(result.current.codigo.erro).toBe("O código não está certo. Restam 3 tentativas."));
  api.abrirSessao.mockRejectedValueOnce(new ErroHttp("DEMASIADOS_PEDIDOS", "Demasiadas tentativas.", "x", [], { tentarEmSegundos: 900 }));
  await act(async () => result.current.codigo.escrever("222222"));
  await waitFor(() => expect(result.current.codigo.pausa).toBeGreaterThan(890));
  expect(result.current.codigo.faltam).toBeGreaterThan(890);
  await act(async () => result.current.codigo.escrever("333333"));
  expect(api.abrirSessao).toHaveBeenCalledTimes(2);
});

test("entra com a palavra-passe; se estiver errada, diz e não muda de página", async () => {
  const v = montar(), { result } = v;
  act(() => result.current.alterar("Ana@exemplo.pt"));
  await act(async () => result.current.entrar());
  expect([result.current.erroSenha, api.entrarComSenha.mock.calls.length]).toEqual(["Escreva a palavra-passe.", 0]);
  api.entrarComSenha.mockRejectedValueOnce(new ErroHttp("CREDENCIAIS_INVALIDAS", "O email ou a palavra-passe não estão certos."));
  act(() => result.current.escreverSenha("Errada#1"));
  await act(async () => result.current.entrar());
  await waitFor(() => expect(result.current.erroEntrar).toBe("O email ou a palavra-passe não estão certos."));
  api.entrarComSenha.mockResolvedValue(CONTA);
  act(() => result.current.escreverSenha("Volante#2026"));
  expect(result.current.erroEntrar).toBeNull();
  jest.useFakeTimers();
  await act(async () => result.current.entrar());
  await act(async () => jest.advanceTimersByTime(10));
  expect(api.entrarComSenha.mock.calls.at(-1)![0]).toEqual({ email: "ana@exemplo.pt", senha: "Volante#2026" });
  expect(result.current.garagem).toBe("partiu");
  await act(async () => jest.advanceTimersByTime(SAIDA + TAPAR));
  expect(push).toHaveBeenCalledWith("/painel");
});

test("quem se esqueceu da palavra-passe entra com o código e vai escolher outra", async () => {
  api.abrirSessao.mockResolvedValue(CONTA);
  const v = montar(), { result } = v;
  act(() => result.current.alterar("ana@exemplo.pt"));
  await act(async () => result.current.esqueci());
  passo = new URLSearchParams(location.search).get("passo");
  v.rerender();
  jest.useFakeTimers();
  await act(async () => result.current.codigo.escrever("123456"));
  await act(async () => jest.advanceTimersByTime(10));
  await act(async () => jest.advanceTimersByTime(SAIDA + TAPAR));
  expect(push).toHaveBeenCalledWith("/painel/conta/senha");
});
