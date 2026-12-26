import { Check } from "lucide-react";
import Link from "next/link";
import type { Etapa } from "@/types/percurso.types";

/** No telemóvel só se lê o passo atual; a partir do tablet aparecem todos os nomes. A compacta cabe por cima de um formulário estreito. */
export function Etapas({ etapas, compacta }: { etapas: Etapa[]; compacta?: boolean }) {
  const atual = etapas.findIndex((e) => e.estado === "atual");
  return (
    <nav aria-label="Passos" className={compacta ? "" : "border-b bg-card"}>
      <div className={compacta ? "" : "contentor py-4"}>
        <p className={`font-medium md:hidden ${compacta ? "mb-1 text-sm text-muted-foreground" : "mb-2"}`}>Passo {atual + 1} de {etapas.length}: {etapas[atual]?.nome}</p>
        <ol className={`flex gap-1.5 ${compacta ? "md:gap-2" : "md:gap-4"}`}>
          {etapas.map((e, i) => {
            const conteudo = (
              <>
                <span aria-hidden className={`h-1.5 rounded-full transition-colors duration-500 motion-reduce:transition-none ${e.estado === "por-fazer" ? "bg-border" : "bg-primary"}`} />
                <span className={`flex items-center gap-1.5 leading-none max-md:sr-only ${compacta ? "text-sm" : ""} ${e.estado === "atual" ? "font-semibold" : "text-muted-foreground"}`}>
                  {e.estado === "feita" ? <Check aria-hidden className={`text-primary ${compacta ? "size-3.5" : "size-4"}`} /> : !compacta && <span aria-hidden>{i + 1}.</span>}
                  {e.nome}
                </span>
              </>
            );
            return (
              <li key={e.id} aria-current={e.estado === "atual" ? "step" : undefined} className="flex-1">
                {e.href
                  ? <Link href={e.href} className={`foco flex flex-col rounded-sm py-1.5 hover:underline ${compacta ? "gap-2" : "gap-3"}`}>{conteudo}</Link>
                  : <span className={`flex flex-col py-1.5 ${compacta ? "gap-2" : "gap-3"}`}>{conteudo}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
