import { create } from "zustand";
import { escreverEuros } from "@/lib/mascara";
import { lerObjetivo, mudarUnidade, SEM_OBJETIVO, type Objetivo } from "@/lib/objetivo";
import type { ContasCalculadora } from "@/types/consulta.types";
import type { Cenario, Operacao, Perfil } from "@/types/simulacao.types";

export interface ValoresSimulador extends Objetivo { reparacao: string; preco: string; desconto: string }
export const SEM_VALORES: ValoresSimulador = { ...SEM_OBJETIVO, reparacao: "", preco: "", desconto: "5" };

/** O que se escolheu e escreveu nas contas da Calculadora. Cada cenário guarda os seus valores: "ganhar 1500" não serve para "receber 12500". */
interface EstadoSimulador { perfil: Perfil; operacao: Operacao; valores: Partial<Record<Cenario, ValoresSimulador>>; iva: boolean; /** Só conta para o profissional que compra. */ comLucro: boolean; /** O preço do mercado escrito à mão. */ mediana: string }
const INICIO: EstadoSimulador = { perfil: "lojista", operacao: "comprar", valores: {}, iva: true, comLucro: true, mediana: "" };
export const useSimuladorStore = create<EstadoSimulador>()(() => INICIO);

export const cenarioDe = (s: Pick<EstadoSimulador, "perfil" | "operacao">): Cenario => `${s.perfil}-${s.operacao}`;
export const mudarSimulador = (parte: Partial<Pick<EstadoSimulador, "perfil" | "operacao" | "iva" | "comLucro" | "mediana">>) => useSimuladorStore.setState(parte);
export const escreverSimulador = (id: string, valor: string) => {
  if (id === "mediana") return mudarSimulador({ mediana: valor });
  useSimuladorStore.setState((s) => {
    const atuais = s.valores[cenarioDe(s)] ?? SEM_VALORES;
    return { valores: { ...s.valores, [cenarioDe(s)]: { ...atuais, ...(id === "objetivoEm" ? mudarUnidade(atuais, valor, s.operacao) : { [id]: valor }) } } };
  });
};
/** As contas como estavam quando se guardaram. */
export const reporSimulador = (c: ContasCalculadora) => useSimuladorStore.setState({
  perfil: c.perfil, operacao: c.operacao, comLucro: true, iva: c.perfil === "lojista" ? c.iva : INICIO.iva, mediana: escreverEuros(c.mediana),
  valores: { [cenarioDe(c)]: { ...lerObjetivo(c), reparacao: escreverEuros(c.reparacao), preco: escreverEuros(c.preco), desconto: c.desconto === undefined ? SEM_VALORES.desconto : String(Math.round(c.desconto * 100)) } },
});
export const limparSimulador = () => useSimuladorStore.setState(INICIO);
