import type { Metadata } from "next";
import { Entrada } from "./entrada";

export const metadata: Metadata = { title: "Iniciar sessão | TabelAuto", description: "Inicie sessão no TabelAuto com o seu email, sem palavra-passe." };

export default function PaginaEntrar() {
  return <Entrada />;
}
