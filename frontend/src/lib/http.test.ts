import { pedir } from "./http";

const responder = (corpo: unknown) => {
  global.fetch = jest.fn().mockResolvedValue({ json: async () => corpo });
};

test("devolve só os dados", async () => {
  responder({ sucesso: true, dados: { a: 1 } });
  await expect(pedir("/x")).resolves.toEqual({ a: 1 });
  expect(fetch).toHaveBeenCalledWith("/api/x", undefined);
});

test("passa o erro da API, com os campos", async () => {
  const campos = [{ campo: "preco", mensagem: "Obrigatório" }];
  responder({ sucesso: false, erro: { codigo: "PEDIDO_INVALIDO", mensagem: "Há campos por corrigir.", pedidoId: "p1", campos } });
  await expect(pedir("/x")).rejects.toMatchObject({ codigo: "PEDIDO_INVALIDO", pedidoId: "p1", campos });
});

test("sem rede ou com resposta estranha, diz que a API está indisponível", async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError("rede"));
  await expect(pedir("/x")).rejects.toMatchObject({ codigo: "API_INDISPONIVEL" });
  responder(null);
  await expect(pedir("/x")).rejects.toMatchObject({ codigo: "API_INDISPONIVEL" });
});
