import type { ComponentProps } from "react";
import { CampoPesquisa } from "@/components/campos/CampoPesquisa";
import { Cartao } from "@/components/base/Cartao";

/** Um atalho para quem prefere escrever a escolher nas listas. */
export function PesquisaRapida(campo: Omit<ComponentProps<typeof CampoPesquisa>, "rotulo" | "botao">) {
  return <Cartao titulo="Prefere escrever?"><CampoPesquisa rotulo="Escreva o veículo e nós preenchemos" botao="Preencher" {...campo} /></Cartao>;
}
