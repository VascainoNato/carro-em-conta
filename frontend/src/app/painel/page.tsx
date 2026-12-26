import type { Metadata } from "next";
import { Painel } from "./painel";

export const metadata: Metadata = { title: "O seu painel | QuantoCusta", description: "Comece a comprar ou a vender e volte às suas consultas." };

export default function PaginaPainel() {
  return <Painel />;
}
