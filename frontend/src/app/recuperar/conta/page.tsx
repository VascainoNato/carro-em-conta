import type { Metadata } from "next";
import { PedirConta } from "./pedir";

export const metadata: Metadata = { title: "Recuperar a conta | CarroEmConta", description: "Peça para recuperar a conta se já não consegue abrir o email com que a criou." };

export default function PaginaRecuperarConta() {
  return <PedirConta />;
}
