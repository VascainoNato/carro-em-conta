import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import * as consultas from "@/services/consulta.service";
import * as servico from "@/services/partilha.service";
import type { PedidoPartilha } from "@/types/partilha.types";
import { usePartilha } from "./usePartilha";

jest.mock("@/services/partilha.service");
jest.mock("@/services/consulta.service");
const api = jest.mocked(servico);
const PEDIDO: PedidoPartilha = {
  tipo: "avaliacao", contas: { perfil: "lojista", operacao: "comprar", objetivo: 1500, reparacao: 0, preco: 9900, iva: true, mediana: null },
  entrada: { operacao: "comprar", marca: "Renault", modelo: "clio", ano: 2020, km: 88000, combustivel: null, caixa: null, preco: null, reparacao: 0 },
};
const montar = (consulta: string | null = null, comQuem: "loja" | "stands" | null = null) => {
  const cliente = new QueryClient();
  return renderHook(() => usePartilha(PEDIDO, consulta, comQuem), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> });
};
beforeEach(() => { jest.resetAllMocks(); jest.mocked(consultas).marcarPartilhada.mockResolvedValue({ id: "c1" } as Awaited<ReturnType<typeof consultas.marcarPartilhada>>); });

test("só cria o link ao abrir, e a mensagem não diz valores", async () => {
  api.criarPartilha.mockResolvedValue({ codigo: "abc", expiraEm: "2027-03-26T10:00:00.000Z" });
  const { result } = montar();
  expect(api.criarPartilha).not.toHaveBeenCalled();
  act(() => result.current.abrir());
  await waitFor(() => expect(result.current.estado).toBe("pronto"));
  const l = result.current.link!;
  expect(l.url).toBe("http://localhost/partilha/abc");
  expect(decodeURIComponent(l.whatsapp)).toBe("https://wa.me/?text=O preço de mercado: Renault Clio de 2020\nhttp://localhost/partilha/abc");
  expect(l.whatsapp + l.email).not.toMatch(/9900|1500/);
});
test("para fora, o lucro só segue se a pessoa o escolher", async () => {
  api.criarPartilha.mockImplementation(async (p) => ({ codigo: p.tipo === "avaliacao" && p.contas ? "tudo" : "mercado", expiraEm: "2027-03-26T10:00:00.000Z" }));
  const { result } = montar();
  act(() => result.current.abrir());
  await waitFor(() => expect(result.current.link?.url).toMatch(/mercado$/));
  expect(api.criarPartilha.mock.calls.map(([p]) => p)).toEqual([{ ...PEDIDO, contas: null }]);
  act(() => result.current.mudarModo("tudo"));
  // O link de uma opção nunca fica à vista com a outra escolhida.
  expect(result.current.link).toBeNull();
  await waitFor(() => expect(result.current.link?.url).toMatch(/tudo$/));
});
test("numa loja, começa nos colegas e só cria o link se a pessoa o pedir", async () => {
  api.criarPartilha.mockResolvedValue({ codigo: "abc", expiraEm: "2027-03-26T10:00:00.000Z" });
  const { result } = montar("c1", "loja");
  act(() => result.current.abrir());
  expect([result.current.destino, result.current.modo]).toEqual(["pessoas", "tudo"]);
  await act(async () => {});
  expect(api.criarPartilha).not.toHaveBeenCalled(); expect(consultas.marcarPartilhada).not.toHaveBeenCalled();
  act(() => result.current.mudarDestino!("link"));
  expect(result.current.modo).toBe("mercado");
  await waitFor(() => expect(result.current.estado).toBe("pronto"));
});
test("um particular a falar com um stand pode enviar-lhe o resultado, e as contas só seguem se quiser", async () => {
  api.criarPartilha.mockResolvedValue({ codigo: "abc", expiraEm: "2027-03-26T10:00:00.000Z" });
  const { result } = montar("c1", "stands");
  expect([result.current.destino, result.current.modo]).toEqual(["link", "mercado"]);
  act(() => result.current.mudarDestino!("pessoas"));
  expect([result.current.destino, result.current.modo]).toEqual(["pessoas", "mercado"]);
});
test("se falhar, diz porquê e deixa tentar outra vez", async () => {
  api.criarPartilha.mockRejectedValueOnce(new ErroHttp("API_INDISPONIVEL", "Sem servidor.")).mockResolvedValue({ codigo: "abc", expiraEm: "2027-03-26T10:00:00.000Z" });
  const { result } = montar();
  act(() => result.current.abrir());
  await waitFor(() => expect([result.current.estado, result.current.erro]).toEqual(["erro", "Sem servidor."]));
  act(() => result.current.tentar());
  await waitFor(() => expect(result.current.estado).toBe("pronto"));
});
test("a consulta só conta como partilhada quando há link", async () => {
  api.criarPartilha.mockResolvedValue({ codigo: "abc", expiraEm: "2027-03-26T10:00:00.000Z" });
  const { result } = montar("c1");
  expect(consultas.marcarPartilhada).not.toHaveBeenCalled();
  act(() => result.current.abrir());
  await waitFor(() => expect(jest.mocked(consultas.marcarPartilhada).mock.calls).toEqual([["c1"]]));
});
