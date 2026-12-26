import type { Metadata } from "next";
import { Perfis } from "./perfis";

export const metadata: Metadata = { title: "Criar conta | CarroEmConta", description: "Crie a sua conta no CarroEmConta, como particular ou como profissional." };

export default function PaginaCriarConta() {
  return <Perfis />;
}
