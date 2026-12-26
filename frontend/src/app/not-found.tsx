"use client";

import { EcraErro } from "@/components/EcraErro";

export default function NaoEncontrada() {
  return <EcraErro titulo="Tivemos uma avaria no caminho" texto="Não conseguimos chegar à página que procura: ela não existe ou mudou de endereço. Confirme se o endereço está bem escrito ou volte ao início." />;
}
