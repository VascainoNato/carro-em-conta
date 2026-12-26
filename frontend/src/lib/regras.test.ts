import { z } from "zod";
import { regras, validar } from "./regras";

const erro = (regra: z.ZodType, texto: string) => regra.safeParse(texto).error?.issues[0].message;

test("lê o texto com máscara e devolve o número", () => {
  expect([regras.ano.parse("2009"), regras.km.parse("205.000"), regras.preco("x").parse("6.500,50"), regras.eurosOpcional.parse(""), regras.desconto.parse("")]).toEqual([2009, 205000, 6500.5, null, 0]);
});
test("cada regra explica o que está mal", () => {
  expect([erro(regras.ano, "20"), erro(regras.ano, "")]).toEqual(Array(2).fill("Escreva o ano com 4 algarismos, por exemplo 2009."));
  expect(erro(regras.km, "2.000.001")).toBe("O máximo é 2.000.000 km.");
  expect([erro(regras.preco("Falta"), "0,00"), erro(regras.preco("Falta"), "")]).toEqual(["Falta", "Falta"]);
  expect(erro(regras.euros("Falta"), "0")).toBeUndefined();
  expect(erro(regras.eurosOpcional, "9.000.000")).toBe("O valor máximo é 5.000.000 €.");
  expect(erro(regras.desconto, "60")).toMatch(/50%/);
});
test("validar devolve os dados ou uma mensagem por campo", () => {
  const esquema = z.object({ ano: regras.ano, km: regras.km });
  expect(validar(esquema, { ano: "2009", km: "1.000" })).toEqual({ dados: { ano: 2009, km: 1000 }, erros: {} });
  expect(Object.keys(validar(esquema, { ano: "", km: "" }).erros)).toEqual(["ano", "km"]);
});
