import { Suspense } from "react";
import { Comparador } from "./comparador";

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export default function PaginaComparar() {
  return <Suspense><Comparador /></Suspense>;
}
