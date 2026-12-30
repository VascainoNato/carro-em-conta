import { IconeAnuncio, IconeCalculadora, IconeComparar, IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import { estiloFerramenta } from "@/lib/cores";
import type { TipoConsulta } from "@/types/consulta.types";

const ICONES: Record<TipoConsulta, typeof IconeComprar> = { comprar: IconeComprar, vender: IconeVender, comparar: IconeComparar, calculadora: IconeCalculadora, anuncio: IconeAnuncio };

/** O ícone de uma ferramenta, igual em todo o lado. "cor" pinta-o com a cor dela; sem isso, fica com a do texto. */
export function IconeConsulta({ tipo, className, cor }: { tipo: TipoConsulta; className?: string; cor?: boolean }) {
  const Icone = ICONES[tipo];
  return <Icone className={className} style={cor ? { ...estiloFerramenta(tipo), color: "var(--f-texto)" } : undefined} />;
}
