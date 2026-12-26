import type { Metadata } from "next";
import { Registo } from "../registo";

export const metadata: Metadata = { title: "Criar conta de profissional | QuantoCusta" };

export default function PaginaCriarContaProfissional() {
  return <Registo perfil="lojista" />;
}
