import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import { obterHealth } from "@/services/health.service";
import { montarPainel, useHealth } from "./useHealth";

jest.mock("@/services/health.service");
const fontes = [
  { nome: "olx", autorizada: false, ultimaRecolha: null },
  { nome: "piscapisca", autorizada: true, ultimaRecolha: null },
  { nome: "standvirtual", autorizada: true, ultimaRecolha: "2026-12-25" },
];

test("traduz o estado de cada fonte", () => {
  const { fontes: f } = montarPainel({ api: "ok", banco: "ok", ambiente: "real", fontes }, null);
  expect(f.map((x) => [x.nome, x.texto])).toEqual([
    ["OLX", "Sem autorização"],
    ["PiscaPisca", "Sem recolhas"],
    ["Standvirtual", "Recolha de 25/12/2026"],
  ]);
});

test.each([
  ["API_INDISPONIVEL", "falha", "a-verificar"],
  ["BANCO_INDISPONIVEL", "ok", "falha"],
  ["ERRO_INTERNO", "ok", "a-verificar"],
] as const)("com %s, a API fica %s e o banco %s", (codigo, api, banco) => {
  expect(montarPainel(undefined, new ErroHttp(codigo, "x")).servicos.map((s) => s.situacao)).toEqual([api, banco]);
});

test("passa de a verificar para a funcionar", async () => {
  jest.mocked(obterHealth).mockResolvedValue({ api: "ok", banco: "ok", ambiente: "real", fontes });
  const cliente = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useHealth(), { wrapper });
  expect(result.current.servicos[0].situacao).toBe("a-verificar");
  await waitFor(() => expect(result.current.servicos[0].situacao).toBe("ok"));
  unmount();
});
