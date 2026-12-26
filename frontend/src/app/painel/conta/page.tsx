import type { Metadata } from "next";
import { EditarConta } from "./editar";

export const metadata: Metadata = { title: "Editar conta | CarroEmConta", description: "Mude o nome, a morada e o tipo da sua conta." };

export default function PaginaEditarConta() {
  return <EditarConta />;
}
