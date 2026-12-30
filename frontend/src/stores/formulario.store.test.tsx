import { act, renderHook } from "@testing-library/react";
import { useAcoes, useFormulario } from "./formulario.store";

const VAZIO = { nome: "" }, SEM_ERROS: { nome?: string } = {};

test("cada formulário tem a sua store, e limpar deixa-a como no início", () => {
  const { result } = renderHook(() => ({ a: useFormulario(VAZIO, SEM_ERROS), b: useFormulario(VAZIO, SEM_ERROS) }));
  act(() => { result.current.a.setEscrito((x) => ({ ...x, nome: "Ana" })); result.current.a.falhar({ nome: "Falta" }); });
  expect([result.current.a.escrito.nome, result.current.a.erros.nome, result.current.a.loja.getState().falhas, result.current.b.escrito.nome]).toEqual(["Ana", "Falta", 1, ""]);
  act(() => result.current.a.limpar());
  expect([result.current.a.escrito, result.current.a.erros, result.current.a.loja.getState().falhas]).toEqual([VAZIO, SEM_ERROS, 0]);
});
test("as ações são sempre as mesmas funções, mas chamam a versão mais recente", () => {
  const vistos: string[] = [];
  const { result, rerender } = renderHook(({ versao }) => { const { loja } = useFormulario(VAZIO, SEM_ERROS); useAcoes(loja, { alterar: (id) => { vistos.push(`${versao}:${id}`); } }); return loja; }, { initialProps: { versao: "um" } });
  const { alterar } = result.current.getState();
  alterar("nome", "");
  rerender({ versao: "dois" });
  alterar("nome", "");
  expect(vistos).toEqual(["um:nome", "dois:nome"]);
  expect(result.current.getState().alterar).toBe(alterar);
});

test("sabe que ninguém mexeu, mesmo que o código se atualize e a constante passe a ser outra", () => {
  const { result, rerender } = renderHook(({ vazio }) => useFormulario(vazio, SEM_ERROS), { initialProps: { vazio: { ...VAZIO } } });
  rerender({ vazio: { ...VAZIO } });
  expect(result.current.intacto(result.current.escrito)).toBe(true);
  act(() => result.current.setEscrito((x) => ({ ...x }))); expect(result.current.intacto(result.current.escrito)).toBe(false);
  act(() => result.current.limpar()); expect(result.current.intacto(result.current.escrito)).toBe(true);
});
