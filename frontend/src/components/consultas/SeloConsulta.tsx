import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { estiloFerramenta } from "@/lib/cores";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import type { TipoConsulta } from "@/types/consulta.types";

/** O ícone de uma consulta, num quadrado da cor da ferramenta. */
export function SeloConsulta({ tipo, className = "" }: { tipo: TipoConsulta; className?: string }) {
  return (
    <span aria-hidden style={estiloFerramenta(tipo)} className={`size-11 shrink-0 items-center justify-center rounded-lg border border-(--f-destaque)/35 bg-(--f-fundo) text-(--f-texto) ${className}`}>
      <IconeConsulta tipo={tipo} className="size-6" />
    </span>
  );
}

/** Diz que tipo de consulta é: ícone, nome e a cor da ferramenta. "detalhe" junta o que falta saber, como o negócio da calculadora. */
export function EtiquetaConsulta({ tipo, detalhe, compacta, className = "" }: { tipo: TipoConsulta; detalhe?: string; compacta?: boolean; className?: string }) {
  return (
    <span data-ferramenta={tipo} style={estiloFerramenta(tipo)} className={`inline-flex w-fit shrink-0 items-center border border-(--f-destaque)/45 bg-(--f-fundo) font-semibold text-(--f-texto) ${compacta ? "gap-1 rounded-md px-1.5 py-0.5 text-sm" : "gap-2 rounded-lg px-3 py-1.5 text-lg"} ${className}`}>
      <IconeConsulta tipo={tipo} className={compacta ? "size-4" : "size-6"} />{NOMES_FERRAMENTA[tipo].nome}{detalhe && ` · ${detalhe}`}
    </span>
  );
}
