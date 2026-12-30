import type { CampoFormulario } from "@/types/ecra.types";
import type { Operacao, UnidadeObjetivo } from "@/types/simulacao.types";
import { escreverEuros, escreverPercentagem } from "./mascara";
import { regras } from "./regras";

/** O que se escreve em "Quanto quer ganhar", e em que unidade. Null enquanto a pessoa não escolhe: conta a da página onde está. */
export interface Objetivo { objetivo: string; objetivoEm: UnidadeObjetivo | null }
export const SEM_OBJETIVO: Objetivo = { objetivo: "", objetivoEm: null };

/** Quem compra pensa no que gasta. Quem vende pensa no que recebe. */
export const unidadeDe = (v: Pick<Objetivo, "objetivoEm">, operacao: Operacao): UnidadeObjetivo => v.objetivoEm ?? (operacao === "vender" ? "percentagem-venda" : "percentagem");

const OPCOES: { valor: UnidadeObjetivo; rotulo: string; nome: string }[] = [
  { valor: "percentagem", rotulo: "% compra", nome: "% compra: sobre o que gasta" },
  { valor: "percentagem-venda", rotulo: "% venda", nome: "% venda: sobre o preço de venda" },
  { valor: "euros", rotulo: "Valor fixo", nome: "Valor fixo, em euros" },
];
const AJUDAS: Record<UnidadeObjetivo, string> = {
  percentagem: "Sobre o que paga pelo veículo e as despesas.", "percentagem-venda": "Sobre o preço a que vende o veículo, já negociado.", euros: "O mesmo valor, seja qual for o preço.",
};
/** Acima disto, a API também recusa. */
const MAXIMOS = { percentagem: 100, "percentagem-venda": 80 };

/** O campo do lojista: em percentagem da compra, da venda, ou um valor fixo. */
export const campoLucro = (v: Objetivo, operacao: Operacao, erro?: string): CampoFormulario => {
  const em = unidadeDe(v, operacao);
  return {
    id: "objetivo", rotulo: "Quanto quer ganhar", valor: v.objetivo, erro, mascara: em === "euros" ? "euros" : "lucro", ajuda: AJUDAS[em],
    unidades: { id: "objetivoEm", legenda: "Como quer indicar o lucro", valor: em, opcoes: OPCOES },
  };
};
export const regraLucro = (em: UnidadeObjetivo, falta: string) => (em === "euros" ? regras.euros(falta) : regras.percentagem(falta, MAXIMOS[em]));

/** Passar de percentagem a euros limpa o campo: 1.500 € não são 1.500%. Entre percentagens, o número fica, para se comparar. */
export const mudarUnidade = (v: Objetivo, valor: string, operacao: Operacao): Objetivo => {
  const nova = OPCOES.find((o) => o.valor === valor)!.valor;
  return { objetivo: (nova === "euros") === (unidadeDe(v, operacao) === "euros") ? v.objetivo : "", objetivoEm: nova };
};

/** O que segue para a API. Em euros não se diz a unidade, como antes de haver outra. */
export const comUnidade = (em: UnidadeObjetivo) => (em === "euros" ? {} : { objetivoEm: em });

/** O campo como estava quando se fez a consulta. As antigas não dizem a unidade: são em euros. */
export const lerObjetivo = (c: { objetivo: number; objetivoEm?: UnidadeObjetivo }): Objetivo => {
  const em = c.objetivoEm ?? "euros";
  return em === "euros" ? { objetivo: escreverEuros(c.objetivo) || "0,00", objetivoEm: em } : { objetivo: escreverPercentagem(c.objetivo), objetivoEm: em };
};
