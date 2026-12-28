"use client";

import { EcraErro } from "@/components/ecras/EcraErro";

export default function NaoEncontrada() {
  return <EcraErro titulo="Página não encontrada" texto="A página que procura não existe ou mudou de endereço. Confirme se o endereço está bem escrito ou volte ao início." />;
}
