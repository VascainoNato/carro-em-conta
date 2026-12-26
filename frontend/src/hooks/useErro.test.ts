import { ErroHttp } from "@/lib/http";
import { eInesperado, referenciaDe } from "./useErro";

test("só as avarias tapam o ecrã; os erros previstos ficam junto do campo", () => {
  expect((["ERRO_INTERNO", "BANCO_INDISPONIVEL", "API_INDISPONIVEL"] as const).every((c) => eInesperado(new ErroHttp(c, "")))).toBe(true);
  expect(eInesperado(new TypeError("x"))).toBe(true);
  expect((["CODIGO_INVALIDO", "DEMASIADOS_PEDIDOS", "PEDIDO_INVALIDO", "SERVICO_INDISPONIVEL", "SEM_SESSAO"] as const).some((c) => eInesperado(new ErroHttp(c, "")))).toBe(false);
  expect([referenciaDe(new ErroHttp("ERRO_INTERNO", "", "abc")), referenciaDe(new Error("x"))]).toEqual(["abc", null]);
});
