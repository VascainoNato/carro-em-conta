import type { Conta } from "@/types/conta.types";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { StandDaZona } from "@/types/stands.types";
import { comAno, formatarNumero, nomeModelo, textoKm } from "./formatar";

const juntar = (partes: string[]) => new Intl.ListFormat("pt-PT").format(partes);
/** Entre concelhos e em linha reta: por isso "cerca de". */
export const localDe = (s: Pick<StandDaZona, "concelho" | "distanciaKm">) => (s.distanciaKm < 1 ? `${s.concelho}, no seu concelho` : `${s.concelho}, a cerca de ${formatarNumero(s.distanciaKm)}\u00a0km`);
export const textoEnviados = (stands: StandDaZona[]) => { const nomes = stands.filter((s) => s.enviadoEm).map((s) => s.nome); return nomes.length ? `Enviado a ${juntar(nomes)}.` : null; };
/** Tudo o que o stand recebe. O que não está aqui, como os preços, não segue. */
export const dadosQueSeguem = (conta: Conta, e: Pick<EntradaAvaliacao, "marca" | "modelo" | "ano" | "anoMin" | "anoMax" | "km" | "kmMin" | "kmMax" | "operacao">) => [
  { rotulo: "Nome", valor: conta.nome }, { rotulo: "Email", valor: conta.email }, { rotulo: "Concelho", valor: conta.morada.concelho.nome },
  { rotulo: "Carro", valor: [comAno(nomeModelo(e), e), textoKm(e)].filter(Boolean).join(", ") }, { rotulo: "Quer", valor: e.operacao === "vender" ? "Vender" : "Comprar" },
];
