import type { ComponentProps } from "react";
import { CampoPesquisa } from "@/components/CampoPesquisa";
import { Cartao } from "@/components/Cartao";

/** Um atalho para quem prefere escrever a escolher nas listas. */
export function PesquisaRapida(campo: Omit<ComponentProps<typeof CampoPesquisa>, "rotulo" | "botao">) {
  return <Cartao titulo="Prefere escrever?"><CampoPesquisa rotulo="Escreva o carro e nós preenchemos" botao="Preencher" {...campo} /></Cartao>;
}
