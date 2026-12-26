import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as servico from "@/services/conta.service";
import type { Concelho, Conta } from "@/types/conta.types";
import { lerMudancas, useEditarConta } from "./useEditarConta";

jest.mock("next/navigation", () => ({ usePathname: () => "/painel/conta", useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("@/services/conta.service");
const api = jest.mocked(servico);

const PORTO: Concelho = { codigo: "1312", nome: "Porto", distrito: "Porto" }, LISBOA: Concelho = { codigo: "1106", nome: "Lisboa", distrito: "Lisboa" };
const ANA: Conta = { id: "ana", email: "ana@exemplo.pt", nome: "Ana Silva", tipo: "particular", stand: null, loja: null, permissoes: ["consultas:proprias", "conta:editar", "conta:tipo"], temSenha: true, criadaEm: "2026-12-26T10:00:00Z", morada: { rua: "Rua das Flores, 10", codigoPostal: "4050-262", localidade: "Porto", concelho: PORTO } };
const STAND = { nome: "Auto Silva", nif: "501964843", verificado: false };
const VALORES = { tipo: "particular" as const, nome: "Ana Silva", nomeStand: "", nif: "", rua: "Rua das Flores, 10", codigoPostal: "4050-262", localidade: "Porto", concelho: "Porto (Porto)" };

function montar(conta: Conta) {
  const cliente = new QueryClient();
  cliente.setQueryData(["conta"], conta);
  return { cliente, ...renderHook(() => useEditarConta(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> }) };
}
type Vista = { current: ReturnType<typeof useEditarConta> };
const valor = (r: Vista, id: string) => r.current.formulario.linhas.flat().find((c) => c.id === id)?.valor;
const erro = (r: Vista, id: string) => r.current.formulario.linhas.flat().find((c) => c.id === id)?.erro;
const escrever = (r: Vista, id: string, v: string) => act(async () => r.current.formulario.loja.getState().alterar(id, v));
const guardar = (r: Vista) => act(async () => r.current.formulario.loja.getState().avancar());

beforeEach(() => { jest.resetAllMocks(); api.obterConcelhos.mockResolvedValue([PORTO, LISBOA]); });

test("só segue o que mudou", () => {
  const ler = (v: object, conta = ANA) => lerMudancas(conta, { ...VALORES, ...v }, [PORTO, LISBOA]).mudancas;
  expect(ler({})).toEqual({});
  expect(ler({ nome: "Ana Sousa" })).toEqual({ dados: { nome: "Ana Sousa" } });
  expect(ler({ concelho: "lisboa" })).toEqual({ dados: { morada: { rua: "Rua das Flores, 10", codigoPostal: "4050-262", localidade: "Porto", concelho: "1106" } } });
  expect(ler({ tipo: "lojista", nomeStand: "Auto Silva", nif: "501 964 843" })).toEqual({ stand: { nomeStand: "Auto Silva", nif: "501964843" } });
  expect(ler({}, { ...ANA, tipo: "lojista", stand: STAND })).toEqual({ stand: null });
  expect(lerMudancas(ANA, { ...VALORES, tipo: "lojista", rua: "" }, [PORTO]).erros).toEqual({ nomeStand: "Escreva o nome do stand.", nif: "O NIF não está certo. Confirme os 9 algarismos.", rua: "Escreva a rua e o número." });
});

test("guarda, avisa e fica com a conta nova", async () => {
  const { result, cliente } = montar(ANA);
  api.alterarConta.mockResolvedValue({ ...ANA, nome: "Ana Sousa" });
  await guardar(result);
  expect(result.current.guardado).toBe("Não havia nada para guardar.");
  await escrever(result, "nome", "Ana Sousa");
  expect(result.current.guardado).toBeNull();
  await guardar(result);
  await waitFor(() => expect(result.current.guardado).toBe("Alterações guardadas."));
  expect(cliente.getQueryData<Conta>(["conta"])?.nome).toBe("Ana Sousa");
  expect(api.passarAParticular).not.toHaveBeenCalled();
});

test("se a segunda parte falhar, repete-se só ela", async () => {
  const { result } = montar(ANA);
  api.passarALojista.mockResolvedValue({ ...ANA, tipo: "lojista", stand: STAND });
  api.alterarConta.mockRejectedValueOnce(new Error("Sem ligação.")).mockResolvedValue({ ...ANA, nome: "Ana Sousa", tipo: "lojista", stand: STAND });
  act(() => result.current.mudarTipo("lojista"));
  await escrever(result, "nomeStand", "Auto Silva"); await escrever(result, "nif", "501964843"); await escrever(result, "nome", "Ana Sousa");
  await guardar(result);
  await waitFor(() => expect(result.current.formulario.erro).toBe("Sem ligação."));
  await guardar(result);
  await waitFor(() => expect(result.current.guardado).toBe("Alterações guardadas."));
  expect(api.passarALojista).toHaveBeenCalledTimes(1);
});

test("um NIF de outra conta aparece no campo", async () => {
  const { result } = montar(ANA);
  api.passarALojista.mockRejectedValue(new ErroHttp("PEDIDO_INVALIDO", "Há campos por corrigir.", undefined, [{ campo: "nif", mensagem: "Já existe uma conta com este NIF." }]));
  act(() => result.current.mudarTipo("lojista"));
  await escrever(result, "nomeStand", "Auto Silva"); await escrever(result, "nif", "501964843");
  await guardar(result);
  await waitFor(() => expect(erro(result, "nif")).toBe("Já existe uma conta com este NIF."));
  expect(result.current.formulario.erro).toBeNull();
});

test("um código postal novo troca a morada guardada, e o antigo devolve-a", async () => {
  const { result } = montar(ANA);
  api.procurarCodigoPostal.mockImplementation(async (codigo) => codigo === "1100-148" ? { codigoPostal: codigo, localidade: "Lisboa", concelho: LISBOA, ruas: ["Rua Augusta", "Rua da Prata"] } : { codigoPostal: codigo, localidade: "Porto", concelho: PORTO, ruas: [] });
  await escrever(result, "codigoPostal", "1100-148");
  await waitFor(() => expect(valor(result, "concelho")).toBe("Lisboa (Lisboa)"));
  expect([valor(result, "rua"), valor(result, "localidade")]).toEqual(["", "Lisboa"]);
  await escrever(result, "codigoPostal", "4050-262");
  await waitFor(() => expect([valor(result, "rua"), valor(result, "localidade"), valor(result, "concelho")]).toEqual(["Rua das Flores, 10", "Porto", "Porto (Porto)"]));
  api.procurarCodigoPostal.mockRejectedValue(new Error("Não encontrámos esse código postal."));
  await escrever(result, "codigoPostal", "9999-999");
  expect(valor(result, "rua")).toBe("Rua das Flores, 10");
});
