import type { Metadata } from "next";
import { Suspense } from "react";
import { PaginaMercado } from "./mercado";

export const metadata: Metadata = { title: "Mercado | TabelAuto", description: "O mercado da zona e os pedidos de propostas a stands." };

export default function Pagina() {
  return <Suspense><PaginaMercado /></Suspense>;
}
