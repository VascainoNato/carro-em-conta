import { act, renderHook } from "@testing-library/react";
import { useMenu } from "./useMenu";

const onde = { caminho: "/", comSessao: false, painel: null, lateral: false };
jest.mock("./useNavegacao", () => ({ useNavegacao: () => onde }));

test("o menu fecha ao mudar de página e quando o ecrã fica largo", () => {
  let avisar = () => {};
  const consulta = { matches: false, addEventListener: (_: string, f: () => void) => { avisar = f; }, removeEventListener: () => {} };
  window.matchMedia = (() => consulta) as unknown as typeof window.matchMedia;
  const { result, rerender } = renderHook(() => useMenu());

  act(() => result.current.mudar(true));
  expect(result.current.aberto).toBe(true);
  onde.caminho = "/comprar";
  rerender();
  expect(result.current.aberto).toBe(false);

  act(() => result.current.mudar(true));
  consulta.matches = true;
  act(() => avisar());
  expect(result.current.aberto).toBe(false);
});
