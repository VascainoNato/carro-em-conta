import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import { camposInteresse, escreverInteresse, lerInteresse } from "@/lib/interesse";
import * as consultas from "@/services/consulta.service";
import * as contas from "@/services/conta.service";
import { tirarPendente } from "@/stores/pendente.store";
import type { Conta } from "@/types/conta.types";
import type { Consulta, NovaConsulta } from "@/types/consulta.types";
import { trazerPendente, usePendente } from "./usePendente";

jest.mock("@/services/consulta.service"); jest.mock("@/services/conta.service");
const api = jest.mocked(consultas), aContas = jest.mocked(contas);
const PEDIDO: NovaConsulta = { tipo: "comparacao", modelos: [] };
const montar = () => { const c = new QueryClient(); return renderHook(() => usePendente(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={c}>{children}</QueryClientProvider> }); };
beforeEach(() => { jest.clearAllMocks(); tirarPendente(); api.guardarPendente.mockResolvedValue(null); });

test("com sessão segue logo; sem ela, guarda e pede a conta", async () => {
  aContas.obterConta.mockResolvedValue({ id: "a" } as Conta);
  const seguir = jest.fn(), com = montar(); act(() => com.result.current.exigirConta(PEDIDO, seguir));
  await waitFor(() => expect(seguir).toHaveBeenCalled()); expect(api.guardarPendente).not.toHaveBeenCalled();
  aContas.obterConta.mockResolvedValue(null);
  const nunca = jest.fn(), sem = montar(); act(() => sem.result.current.exigirConta(PEDIDO, nunca));
  await waitFor(() => expect(sem.result.current.janela.aberta).toBe(true)); expect(nunca).not.toHaveBeenCalled(); expect(tirarPendente().guardada).toBe(true);
});

test("se a sessão acabou a meio, a consulta fica guardada; outro erro não a guarda", async () => {
  const { result } = montar();
  act(() => result.current.aoFalhar(PEDIDO)(new Error("rede"))); expect(api.guardarPendente).not.toHaveBeenCalled();
  act(() => result.current.aoFalhar(PEDIDO)(new ErroHttp("SEM_SESSAO", "Inicie sessão."))); await waitFor(() => expect(result.current.janela.aberta).toBe(true));
});

test("ao abrir a sessão, sabe onde está o resultado; se falhar, só avisa quem deixou uma", async () => {
  api.abrirPendente.mockResolvedValue({ id: "x", numero: "TA", nome: null, tipo: "comparacao", modelos: [], resultados: [], feitaEm: new Date().toISOString(), partilhadaEm: null } as Consulta);
  await trazerPendente(); expect(tirarPendente().href).toBe("/comparar?passo=resultado&consulta=x"); expect(tirarPendente().href).toBeNull();
  api.abrirPendente.mockResolvedValue(null); await trazerPendente(); expect(tirarPendente()).toEqual({ guardada: false, href: null, falhou: false });
  api.abrirPendente.mockRejectedValue(new Error("x")); await trazerPendente(); expect(tirarPendente().falhou).toBe(false);
});

test("quem vai comprar ou vender diz quando; quem só quer o valor, não", () => {
  expect(lerInteresse({}).erros).toEqual({ intencao: "Escolha o que pretende." });
  expect(lerInteresse({ intencao: "negocio" }).erros).toEqual({ prazo: "Escolha quando." });
  expect(lerInteresse({ intencao: "valor", prazo: "1-mes" }).interesse).toEqual({ intencao: "valor", prazo: null });
  const i = lerInteresse({ intencao: "negocio", prazo: "1-mes" }).interesse!; expect(lerInteresse(escreverInteresse(i)).interesse).toEqual(i);
  expect(camposInteresse({ intencao: "valor" }, "vender").map((c) => c.id)).toEqual(["intencao"]); expect(camposInteresse(escreverInteresse(i), "vender").map((c) => c.opcoes[1].rotulo)).toEqual(["Vender o veículo", "De imediato"]);
});
