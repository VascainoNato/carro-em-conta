import { Calculator, CarFront, Scale, Tag } from "lucide-react";
import type { TipoConsulta } from "@/types/consulta.types";

/** Os mesmos ícones do menu, para se reconhecer a página onde se fez a consulta. */
const ICONES = { comprar: CarFront, vender: Tag, comparar: Scale, calculadora: Calculator };

export function IconeConsulta({ tipo, className }: { tipo: TipoConsulta; className?: string }) {
  const Icone = ICONES[tipo];
  return <Icone aria-hidden className={className} />;
}
