import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/conta.service";
import * as servicoLoja from "@/services/loja.service";
import type { Conta } from "@/types/conta.types";
import { guardarEmail } from "@/stores/acesso.store";
import { usePartida } from "@/stores/partida.store";
import { lerRegisto, useRegisto } from "./useRegisto";

const push = jest.fn();
let passo: string | null = null;
jest.mock("next/navigation", () => ({ usePathname: () => "/criar-conta/profissional", useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams(passo ? { passo } : {}) }));
jest.mock("@/services/conta.service");
jest.mock("@/services/loja.service");
const api = jest.mocked(servico), apiLoja = jest.mocked(servicoLoja);

const LISBOA = { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" };
const COMPLETO = { nome: "Ana Silva", email: "ANA@exemplo.pt", nomeStand: "Auto Silva", nif: "501 964 843", rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: "lisboa", termos: "sim" };
const CONTA = { id: "1", nome: "Ana Silva", email: "ana@exemplo.pt", tipo: "particular", stand: null, loja: null, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo"], criadaEm: "", morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: LISBOA } } satisfies Conta;
const STAND: Conta = { ...CONTA, tipo: "lojista", stand: { nome: "Auto Silva", nif: "501964843", verificado: false } };

test("o registo do particular não pede nem envia dados de stand", () => {
  expect(lerRegisto("particular", { ...COMPLETO, nomeStand: "", nif: "" }, [LISBOA])).toEqual({ erros: {}, pedido: {
    conta: { nome: "Ana Silva", email: "ana@exemplo.pt", aceitaTermos: true, morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: "1106" } }, stand: null,
  } });
  expect(Object.keys(lerRegisto("lojista", { ...COMPLETO, nif: "501964842", concelho: "Atlântida", termos: "" }, [LISBOA]).erros).sort()).toEqual(["concelho", "nif", "termos"]);
});

function montar(...pedido: Parameters<typeof useRegisto>) {
  const cliente = new QueryClient();
  const v = renderHook(() => useRegisto(...pedido), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> });
  const mudar = async (f: () => void) => { await act(async () => f()); passo = new URLSearchParams(location.search).get("passo"); v.rerender(); };
  return { ...v, cliente, mudar };
}
async function preencher() {
  const { mudar, cliente, ...v } = montar("lojista");
  await waitFor(() => expect(api.obterConcelhos).toHaveBeenCalled());
  await mudar(() => Object.entries(COMPLETO).forEach(([id, valor]) => v.result.current.loja.getState().alterar(id, valor)));
  await mudar(() => v.result.current.loja.getState().avancar());
  expect(v.result.current.passo).toBe("morada");
  await mudar(() => v.result.current.loja.getState().avancar());
  return { ...v, cliente, mudar };
}
beforeEach(() => {
  jest.resetAllMocks();
  window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as never;
  passo = null;
  window.history.replaceState(null, "", "/criar-conta/profissional");
  guardarEmail("");
  api.obterConta.mockResolvedValue(null);
  api.obterConcelhos.mockResolvedValue([LISBOA]);
  api.verificarConta.mockResolvedValue({ emailLivre: true, nifLivre: true });
  api.procurarCodigoPostal.mockRejectedValue(new ErroHttp("NAO_ENCONTRADO", "Não encontrámos este código postal."));
  api.criarConta.mockResolvedValue({ entradaId: "um", expiraEmSegundos: 600, reenviarEmSegundos: 60 });
});

test("o profissional abre a sessão e junta o stand; se isso falhar, não volta a gastar o código", async () => {
  const { result, cliente, mudar } = await preencher();
  expect(result.current.passo).toBe("codigo");
  api.abrirSessao.mockResolvedValue(CONTA);
  api.passarALojista.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "Sem ligação."));
  await mudar(() => result.current.codigo.escrever("123456"));
  await waitFor(() => expect(result.current.codigo.erro).toBe("Sem ligação."));
  expect(result.current.etapa).toBe("foto");
  api.passarALojista.mockResolvedValue(STAND);
  await mudar(() => result.current.codigo.confirmar());
  await waitFor(() => expect(cliente.getQueryData(["conta"])).toEqual(STAND));
  await mudar(() => {});
  expect(api.abrirSessao).toHaveBeenCalledTimes(1);
  expect(api.passarALojista).toHaveBeenLastCalledWith({ nomeStand: "Auto Silva", nif: "501964843" });
  expect(push).toHaveBeenCalledWith("/painel");
  expect(renderHook(() => usePartida()).result.current.aviso).toBeNull();
});

test("se o email já tinha conta de profissional, entra nela sem mexer no stand", async () => {
  const { result, mudar } = await preencher();
  const partida = renderHook(() => usePartida());
  api.abrirSessao.mockResolvedValue({ ...STAND, nome: "Outro Nome" });
  await mudar(() => result.current.codigo.escrever("123456"));
  await waitFor(() => expect(partida.result.current.aviso).toMatch("Já tinha conta"));
  expect(api.passarALojista).not.toHaveBeenCalled();
});

test("os erros da API aparecem junto do campo", async () => {
  api.criarConta.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Há campos por corrigir.", "x", [{ campo: "morada.localidade", mensagem: "Escreva a localidade." }]));
  const { result } = await preencher();
  await waitFor(() => expect(result.current.linhas.flat().find((c) => c.id === "localidade")?.erro).toBe("Escreva a localidade."));
  expect([result.current.passo, result.current.erro]).toEqual(["morada", null]);
});

test("o código postal preenche a morada sem apagar o que a pessoa escreveu", async () => {
  const { result, mudar } = await preencher();
  await mudar(() => { passo = "morada"; window.history.replaceState(null, "", "?passo=morada"); });
  const campo = (id: string) => result.current.linhas.flat().find((c) => c.id === id)!;
  const escrever = (id: string, valor: string) => mudar(() => result.current.loja.getState().alterar(id, valor));
  const porto = { codigoPostal: "4050-262", localidade: "Porto", concelho: { codigo: "1312", nome: "Porto", distrito: "Porto" }, ruas: ["Rua Flores"] };
  for (const id of ["rua", "localidade", "concelho"]) await escrever(id, "");
  api.procurarCodigoPostal.mockResolvedValueOnce(porto);
  await escrever("codigoPostal", "4050-262");
  await waitFor(() => expect(campo("rua").valor).toBe("Rua Flores"));
  expect([campo("localidade").valor, campo("concelho").valor, campo("rua").ajuda]).toEqual(["Porto", "Porto (Porto)", "Acrescente o número da porta."]);

  await escrever("rua", "Rua Flores, 10");
  await escrever("codigoPostal", "9999-999");
  await waitFor(() => expect(campo("codigoPostal").ajuda).toBe("Não encontrámos este código postal."));
  expect([campo("rua").valor, campo("localidade").valor, campo("concelho").valor]).toEqual(["Rua Flores, 10", "", ""]);
});

test("se a pessoa mudar o código a meio, a resposta antiga não conta", async () => {
  const { result, mudar } = await preencher();
  await mudar(() => { passo = "morada"; window.history.replaceState(null, "", "?passo=morada"); });
  const valor = (id: string) => result.current.linhas.flat().find((c) => c.id === id)!.valor;
  await mudar(() => result.current.loja.getState().alterar("localidade", ""));
  let responder!: (m: never) => void;
  api.procurarCodigoPostal.mockReturnValueOnce(new Promise((r) => { responder = r; }));
  await mudar(() => result.current.loja.getState().alterar("codigoPostal", "4050-262"));
  await mudar(() => result.current.loja.getState().alterar("codigoPostal", "4050-26"));
  await mudar(() => responder({ codigoPostal: "4050-262", localidade: "Porto", concelho: LISBOA, ruas: [] } as never));
  expect(valor("localidade")).toBe("");
});

test("ao sair de um campo mal preenchido avisa logo; vazio, só ao avançar", async () => {
  const { result, mudar } = await preencher();
  await mudar(() => { passo = null; window.history.replaceState(null, "", "/criar-conta/profissional"); });
  const erro = (id: string) => result.current.linhas.flat().find((c) => c.id === id)!.erro;
  await mudar(() => { result.current.loja.getState().alterar("nif", "501 964 842"); result.current.loja.getState().alterar("nome", ""); });
  expect(result.current.passo).toBe("dados");
  await mudar(() => { result.current.loja.getState().conferir("nif"); result.current.loja.getState().conferir("nome"); });
  expect([erro("nif"), erro("nome")]).toEqual(["O NIF não está certo. Confirme os 9 algarismos.", undefined]);
  await mudar(() => result.current.loja.getState().avancar());
  expect(erro("nome")).toBe("Escreva o seu nome.");
});

test("um email ou um NIF que já tenha conta não passa dos dados", async () => {
  api.verificarConta.mockResolvedValue({ emailLivre: false, nifLivre: false });
  const { result, mudar } = montar("lojista");
  await mudar(() => Object.entries(COMPLETO).forEach(([id, valor]) => result.current.loja.getState().alterar(id, valor)));
  await mudar(() => result.current.loja.getState().avancar());
  const erro = (id: string) => result.current.linhas.flat().find((c) => c.id === id)!.erro;
  await waitFor(() => expect(erro("email")).toMatch("Já existe uma conta com este email"));
  expect([erro("nif"), result.current.passo]).toEqual(["Já existe uma conta com este NIF.", "dados"]);
  // Sair do campo não apaga o aviso.
  await mudar(() => result.current.loja.getState().conferir("nif"));
  expect(erro("nif")).toBe("Já existe uma conta com este NIF.");
  expect(api.verificarConta.mock.calls[0][0]).toEqual({ email: "ana@exemplo.pt", nif: "501964843" });
  expect(api.criarConta).not.toHaveBeenCalled();
});

test("o convite pede só o nome, a morada e os termos, e abre a conta sem código", async () => {
  const vendedor: Conta = { ...CONTA, tipo: "vendedor", loja: { id: "l1", nome: "Auto Silva" } };
  apiLoja.aceitarConvite.mockResolvedValue(vendedor);
  const { result, cliente, mudar } = montar("particular", { token: "segredo", email: "ana@exemplo.pt", loja: "Auto Silva" });
  await waitFor(() => expect(api.obterConcelhos).toHaveBeenCalled());
  const campos = () => result.current.linhas.flat().map((l) => l.id);
  expect(campos()).toEqual(["nome"]);
  await mudar(() => result.current.loja.getState().alterar("nome", "Ana Silva"));
  await mudar(() => result.current.loja.getState().avancar());
  expect(campos()).toEqual(["codigoPostal", "localidade", "rua", "concelho"]);
  await mudar(() => (["codigoPostal", "localidade", "rua", "concelho", "termos"] as const).forEach((id) => result.current.loja.getState().alterar(id, COMPLETO[id])));
  await mudar(() => result.current.loja.getState().avancar());
  await waitFor(() => expect(cliente.getQueryData(["conta"])).toEqual(vendedor));
  expect(apiLoja.aceitarConvite.mock.calls[0][0]).toEqual({ token: "segredo", nome: "Ana Silva", aceitaTermos: true, morada: { rua: "Rua A, 1", codigoPostal: "1000-001", localidade: "Lisboa", concelho: "1106" } });
  expect([api.criarConta.mock.calls.length, api.abrirSessao.mock.calls.length]).toEqual([0, 0]);
});
