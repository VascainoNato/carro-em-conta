import type { Metadata } from "next";
import { Suspense } from "react";
import { PaginaGaragem } from "./garagem";

export const metadata: Metadata = { title: "Garagem | TabelAuto", description: "Os seus veículos e o preço de mercado de cada um." };

export default function Pagina() {
  return <Suspense><PaginaGaragem /></Suspense>;
}
