import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { estiloFerramenta } from "@/lib/cores";
import type { TipoConsulta } from "@/types/consulta.types";

/** O ícone de uma consulta, num quadrado da cor da ferramenta. */
export function SeloConsulta({ tipo, className = "" }: { tipo: TipoConsulta; className?: string }) {
  return (
    <span aria-hidden style={estiloFerramenta(tipo)} className={`size-11 shrink-0 items-center justify-center rounded-lg border border-(--f-destaque)/35 bg-(--f-fundo) text-(--f-texto) ${className}`}>
      <IconeConsulta tipo={tipo} className="size-6" />
    </span>
  );
}
