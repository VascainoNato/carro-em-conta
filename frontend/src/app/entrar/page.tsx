import type { Metadata } from "next";
import { Entrada } from "./entrada";

export const metadata: Metadata = { title: "Entrar | QuantoCusta", description: "Entre no QuantoCusta com o seu email, sem palavra-passe." };

export default function PaginaEntrar() {
  return <Entrada />;
}
