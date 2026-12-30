"use client";

import { Seletor } from "@/components/campos/Seletor";
import { useSeparadorComparar } from "@/hooks/useAnuncio";
import { AvaliarAnuncio } from "./anuncio";
import { Comparador } from "./comparador";

/** Comparar carros entre si, ou um anúncio com o mercado. */
export function Comparar() {
  const { separador, separadores, mudar } = useSeparadorComparar();
  const escolha = <div className="sobre-estrada w-full sm:max-w-md"><Seletor nome="separador-comparar" legenda="O que quer comparar" opcoes={separadores} valor={separador} mudar={mudar} /></div>;
  return separador === "anuncio" ? <AvaliarAnuncio separadores={escolha} /> : <Comparador separadores={escolha} />;
}
