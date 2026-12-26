import { Suspense } from "react";
import { Etapas } from "@/components/Etapas";
import { etapasComparar } from "@/lib/percurso";
import { Comparador } from "./comparador";

/** O passo vem do endereço, que só se conhece no browser. */
export default function PaginaComparar() {
  return <Suspense fallback={<Etapas etapas={etapasComparar("modelos")} />}><Comparador /></Suspense>;
}
