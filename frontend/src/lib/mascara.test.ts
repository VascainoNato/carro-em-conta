import { formatarEuros, formatarValor, lerEuros, lerInteiro } from "./formatar";
import { aplicarMascara, completar, escreverPercentagem, posicaoCursor } from "./mascara";

test("separa os milhares enquanto se escreve", () => {
  expect(["2", "2050", "205.0000", "205 000", "0050", "abc"].map((t) => aplicarMascara(t, "km"))).toEqual(["2", "2.050", "2.050.000", "205.000", "50", ""]);
  expect(aplicarMascara("20091", "ano")).toBe("2009");
  expect(aplicarMascara("100", "percentagem")).toBe("10");
});
test("os euros aceitam cêntimos, com vírgula ou com ponto", () => {
  expect(["6500", "6500,", "6500,5", "6.500,559", ",5", "6500.50", "6.500.", "6.50"].map((t) => aplicarMascara(t, "euros")))
    .toEqual(["6.500", "6.500,", "6.500,5", "6.500,55", "0,5", "6.500,50", "6.500,", "650"]);
  expect(["", "6.500", "6.500,", "6.500,5"].map((t) => completar(t, "euros"))).toEqual(["", "6.500,00", "6.500,00", "6.500,50"]);
  expect(completar("205.000", "km")).toBe("205.000");
});
test("a percentagem do lucro aceita três algarismos e duas casas, com vírgula ou ponto", () => {
  expect(["15", "12.5", "12,555", "100", "1000", ",5", "abc"].map((t) => aplicarMascara(t, "lucro"))).toEqual(["15", "12,5", "12,55", "100", "100", "0,5", ""]);
  expect([completar("15", "lucro"), escreverPercentagem(12.5), escreverPercentagem(0)]).toEqual(["15", "12,5", "0"]);
});
test("o valor lido é o mesmo que se vê", () => {
  expect([lerEuros("6.500,00"), lerEuros("6.500,55"), lerEuros("6.500"), lerEuros(""), lerInteiro("205.000")]).toEqual([6500, 6500.55, 6500, null, 205000]);
  expect([formatarEuros(6500.55), formatarValor(6500.5), formatarValor(-1050), formatarValor(0.1 + 0.2)].map((t) => t.replace(/\u00a0/g, " "))).toEqual(["6.501 €", "6.500,50 €", "−1.050 €", "0,30 €"]);
});
test("o cursor fica no mesmo algarismo", () => {
  expect(posicaoCursor("2050", 4, "2.050")).toBe(5);
  expect(posicaoCursor("9205.000", 1, "9.205.000")).toBe(1);
  expect(posicaoCursor("6500", 1, "6.500")).toBe(1);
});
