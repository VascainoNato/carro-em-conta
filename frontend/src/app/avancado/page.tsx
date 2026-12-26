import { Suspense } from "react";
import { Calculadora } from "./calculadora";

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export default function PaginaCalculadora() {
  return <Suspense><Calculadora /></Suspense>;
}
