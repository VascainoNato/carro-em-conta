import type { Metadata } from "next";
import { Perfis } from "./perfis";

export const metadata: Metadata = { title: "Criar conta | QuantoCusta", description: "Crie a sua conta no QuantoCusta, como particular ou como profissional." };

export default function PaginaCriarConta() {
  return <Perfis />;
}
