import type { Metadata } from "next";
import { PedirConta } from "./pedir";

export const metadata: Metadata = { title: "Recuperar a conta | TabelAuto", description: "Peça para recuperar a conta se já não tem acesso ao email com que a criou." };

export default function PaginaRecuperarConta() {
  return <PedirConta />;
}
