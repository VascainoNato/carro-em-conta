import type { Metadata } from "next";
import { Recuperar } from "./recuperar";

export const metadata: Metadata = { title: "Não consegue iniciar sessão? | TabelAuto", description: "O que fazer se o código não chegar ou se já não usa o email da conta." };

export default function PaginaRecuperar() {
  return <Recuperar />;
}
