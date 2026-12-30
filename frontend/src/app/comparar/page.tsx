import { Suspense } from "react";
import { Comparar } from "./separadores";

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export default function PaginaComparar() {
  return <Suspense><Comparar /></Suspense>;
}
