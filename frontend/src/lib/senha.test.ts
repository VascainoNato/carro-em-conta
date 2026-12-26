import { validar } from "./regras";
import { requisitosDe, SENHA_NOVA } from "./senha";

test("cada regra acende-se sozinha, e o nome conta sem acentos", () => {
  const certas = (senha: string) => requisitosDe(senha, "Ana Conceição").map((r) => r.certo);
  expect(certas("")).toEqual([false, false, false, false, false]);
  expect(certas("volante")).toEqual([false, false, false, false, true]);
  expect(certas("CONCEICAO#26")).toEqual([true, true, true, true, false]);
  expect(certas("Volante#2026")).toEqual([true, true, true, true, true]);
});
test("a segunda tem de ser igual à primeira", () => {
  expect(validar(SENHA_NOVA, { nome: "Ana", senha: "Volante#2026", confirmar: "volante#2026" }).erros).toEqual({ confirmar: "As duas palavras-passe não são iguais." });
  expect(validar(SENHA_NOVA, { nome: "Ana", senha: "", confirmar: "" }).erros).toEqual({ senha: "Escreva a palavra-passe.", confirmar: "Escreva a palavra-passe outra vez." });
});
