import { Suspense } from "react";
import { Etapas } from "@/components/Etapas";
import { etapasCalculadora } from "@/lib/percurso";
import { Calculadora } from "./calculadora";

/** O passo vem do endereço, que só se conhece no browser. */
export default function PaginaCalculadora() {
  return <Suspense fallback={<Etapas etapas={etapasCalculadora("carro")} />}><Calculadora /></Suspense>;
}
