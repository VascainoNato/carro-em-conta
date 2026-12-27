import { aplicarMascara, posicaoCursor } from "./mascara";
import { ajudaRua, camposDaMorada, codigoConcelho, montarEtapasRegisto, sugerirConcelhos } from "./registo";
import { nifValido } from "./regras";

const C = [{ codigo: "0806", nome: "Lagoa", distrito: "Faro" }, { codigo: "4201", nome: "Lagoa", distrito: "Ilha de São Miguel" }, { codigo: "0705", nome: "Évora", distrito: "Évora" }];

test("encontra o concelho sem acentos, mas não adivinha quando há dois iguais", () => {
  expect([codigoConcelho("evora", C), codigoConcelho("Lagoa", C), codigoConcelho("Lagoa (ilha de sao miguel)", C), codigoConcelho("", C)]).toEqual(["0705", undefined, "4201", undefined]);
});
test("quem escreve Coimbra vê primeiro Coimbra, e só depois os concelhos do distrito", () => {
  const lista = [{ codigo: "0601", nome: "Arganil", distrito: "Coimbra" }, { codigo: "0603", nome: "Coimbra", distrito: "Coimbra" }, ...C];
  expect(sugerirConcelhos("coimb", lista)).toEqual(["Coimbra (Coimbra)", "Arganil (Coimbra)"]);
  expect(sugerirConcelhos("xyz", lista)).toEqual([]);
});
test("o NIF confere pelo último algarismo", () => {
  expect(["501964843", "501964842", "50196484", "012345678"].map(nifValido)).toEqual([true, false, false, false]);
});
test("o NIF e o código postal ficam separados enquanto se escreve", () => {
  expect(["5019", "501964843999"].map((t) => aplicarMascara(t, "nif"))).toEqual(["501 9", "501 964 843"]);
  expect(["4050", "40502", "4050-262"].map((t) => aplicarMascara(t, "codigoPostal"))).toEqual(["4050", "4050-2", "4050-262"]);
  expect(posicaoCursor("5019", 4, "501 9")).toBe(5);
});
test("depois de a conta estar criada não se volta aos passos", () => {
  expect(montarEtapasRegisto("codigo", "lojista").map((e) => e.href)).toEqual(["/criar-conta", "/criar-conta/profissional", "/criar-conta/profissional?passo=morada", undefined, undefined]);
  expect(montarEtapasRegisto("pronto", "lojista").every((e) => !e.href)).toBe(true);
});
test("com várias ruas no mesmo código postal, não escolhe nenhuma", () => {
  const ruas = ["Rua A", "Rua B"];
  expect(camposDaMorada({ codigoPostal: "7000-001", localidade: "Évora", concelho: C[2], ruas })).toEqual({ rua: "", localidade: "Évora", concelho: "Évora (Évora)" });
  expect([ajudaRua(ruas, ""), ajudaRua(ruas, "Rua A, 1"), ajudaRua([...ruas, "C", "D"], ""), ajudaRua([], "")]).toEqual(["Este código postal é de: Rua A; Rua B.", undefined, "Este código postal tem 4 ruas. Indique a sua.", undefined]);
});
