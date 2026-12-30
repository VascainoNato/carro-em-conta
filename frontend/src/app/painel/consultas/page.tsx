import type { Metadata } from "next";
import { Suspense } from "react";
import { Consultas } from "./consultas";

export const metadata: Metadata = { title: "Consultas | TabelAuto", description: "Os veículos que já consultou e os pedidos de propostas a stands." };

/** O separador vem do endereço, que só se conhece no browser. */
export default function PaginaConsultas() {
  return <Suspense><Consultas /></Suspense>;
}
