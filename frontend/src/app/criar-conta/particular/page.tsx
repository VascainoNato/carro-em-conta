import type { Metadata } from "next";
import { Registo } from "../registo";

export const metadata: Metadata = { title: "Criar conta de particular | CarroEmConta" };

export default function PaginaCriarContaParticular() {
  return <Registo perfil="particular" />;
}
