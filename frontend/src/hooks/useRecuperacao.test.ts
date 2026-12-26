import { lerRecuperacao, type ValoresRecuperacao } from "./useRecuperacao";

jest.mock("@/services/conta.service");
const CERTO: ValoresRecuperacao = { emailConta: "Ana@antigo.exemplo.pt", emailNovo: "ana@novo.exemplo.pt", nome: "Ana Silva", tipo: "particular", nomeStand: "", nif: "", codigoPostal: "1000-001", motivo: "sem-acesso", criada: "nao-sei", mensagem: "Mudei de operador e perdi o email antigo.", confirmo: "sim" };

test("o pedido de um particular não leva stand, NIF nem a confirmação", () => {
  expect(lerRecuperacao(CERTO)).toEqual({ erros: {}, pedido: { emailConta: "ana@antigo.exemplo.pt", emailNovo: "ana@novo.exemplo.pt", nome: "Ana Silva", tipo: "particular", codigoPostal: "1000-001", motivo: "sem-acesso", criada: "nao-sei", mensagem: "Mudei de operador e perdi o email antigo." } });
});
test("o profissional tem de dizer o stand e o NIF", () => {
  expect(Object.keys(lerRecuperacao({ ...CERTO, tipo: "lojista" }).erros).sort()).toEqual(["nif", "nomeStand"]);
  expect(lerRecuperacao({ ...CERTO, tipo: "lojista", nomeStand: "Auto Silva", nif: "501 964 843" }).pedido).toMatchObject({ tipo: "lojista", nomeStand: "Auto Silva", nif: "501964843" });
});
test("diz o que falta, e o email novo não pode ser o da conta", () => {
  expect(Object.keys(lerRecuperacao({ ...CERTO, motivo: "", criada: "", mensagem: "curta", confirmo: "" }).erros).sort()).toEqual(["confirmo", "criada", "mensagem", "motivo"]);
  expect(lerRecuperacao({ ...CERTO, emailNovo: "ANA@antigo.exemplo.pt" }).erros).toEqual({ emailNovo: "Escreva um email diferente do da conta." });
});
