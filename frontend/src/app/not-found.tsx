"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";

export default function NaoEncontrada() {
  return <ErroNaPagina titulo="Página não encontrada" texto="A página que procura não existe ou mudou de endereço. Confirme se o endereço está bem escrito." />;
}
