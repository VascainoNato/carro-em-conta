import type { Metadata } from "next";
import { Entrada } from "./entrada";

export const metadata: Metadata = { title: "Entrar | CarroEmConta", description: "Entre no CarroEmConta com o seu email e a palavra-passe, ou com um código." };

export default function PaginaEntrar() {
  return <Entrada />;
}
