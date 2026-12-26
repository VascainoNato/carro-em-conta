import type { Metadata } from "next";
import { Consultas } from "./consultas";

export const metadata: Metadata = { title: "Consultas | CarroEmConta", description: "Os carros que já consultou, para voltar a ver o resultado." };

export default function PaginaConsultas() {
  return <Consultas />;
}
