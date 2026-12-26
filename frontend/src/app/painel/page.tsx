import type { Metadata } from "next";
import { Painel } from "./painel";

export const metadata: Metadata = { title: "O seu painel | CarroEmConta", description: "Comece a comprar ou a vender e volte às suas consultas." };

export default function PaginaPainel() {
  return <Painel />;
}
