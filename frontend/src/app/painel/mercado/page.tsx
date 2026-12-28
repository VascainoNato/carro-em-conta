import type { Metadata } from "next";
import { Suspense } from "react";
import { PaginaMercado } from "./mercado";

export const metadata: Metadata = { title: "Mercado da zona | TabelAuto", description: "Os carros mais anunciados, os que saem depressa e as mudanças de preço na zona do stand." };

export default function Pagina() {
  return <Suspense><PaginaMercado /></Suspense>;
}
