import type { Metadata } from "next";
import { Colaboradores } from "./colaboradores";

export const metadata: Metadata = { title: "Colaboradores | CarroEmConta", description: "A equipa da sua loja e os acessos de cada um." };

export default function PaginaColaboradores() {
  return <Colaboradores />;
}
