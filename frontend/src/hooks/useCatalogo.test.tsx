import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ErroHttp } from "@/lib/http";
import { obterCatalogo } from "@/services/avaliacao.service";
import { useErroStore } from "@/stores/erro.store";
import { useCatalogo } from "./useCatalogo";
import { criarCliente } from "./useErro";

jest.mock("@/services/avaliacao.service");

test("sem catálogo, a página inicial não mostra a avaria nem repete o pedido", async () => {
  jest.mocked(obterCatalogo).mockRejectedValue(new ErroHttp("API_INDISPONIVEL", "x"));
  const cliente = criarCliente();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useCatalogo(), { wrapper });
  await waitFor(() => expect(cliente.getQueryState(["catalogo"])?.status).toBe("error"));
  expect(result.current).toBeNull();
  expect(useErroStore.getState().erro).toBeNull();
  expect(obterCatalogo).toHaveBeenCalledTimes(1);
  unmount();
  cliente.clear();
});
