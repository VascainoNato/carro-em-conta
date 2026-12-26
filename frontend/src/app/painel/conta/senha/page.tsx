import type { Metadata } from "next";
import { MudarSenha } from "./senha";

export const metadata: Metadata = { title: "Palavra-passe | CarroEmConta", description: "Crie ou mude a palavra-passe da sua conta." };

export default function PaginaSenha() {
  return <MudarSenha />;
}
