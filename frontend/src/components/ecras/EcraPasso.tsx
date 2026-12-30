import { useEffect, useRef, type ReactNode } from "react";
import { EtiquetaConsulta } from "@/components/consultas/SeloConsulta";
import { NumeroConsulta } from "@/components/consultas/NumeroConsulta";
import { Etapas } from "@/components/formularios/Etapas";
import type { TipoConsulta } from "@/types/consulta.types";
import type { Etapa } from "@/types/percurso.types";

interface Props { etapas: Etapa[]; passo: string; titulo: string; texto: string; /** Por cima do título, como os separadores. */ acima?: ReactNode; /** À direita do título. No telemóvel, por baixo. */ lado?: ReactNode; /** O da consulta que está no ecrã. */ numero?: string | null; /** Que consulta é. Só se mostra no resultado. */ ferramenta?: { tipo: TipoConsulta; detalhe?: string }; children: ReactNode }

/** Um passo de um percurso: a barra dos passos, o título e o conteúdo. No resultado, a consulta está feita e a barra sai. */
export function EcraPasso({ etapas, passo, titulo, texto, acima, lado, numero, ferramenta, children }: Props) {
  const cabeca = useRef<HTMLHeadingElement>(null);
  const anterior = useRef(passo);
  const noFim = etapas.at(-1)?.estado === "atual";
  // Ao mudar de passo, o ecrã volta ao topo e o leitor de ecrã lê o novo título.
  useEffect(() => {
    if (anterior.current === passo) return;
    anterior.current = passo;
    window.scrollTo(0, 0);
    cabeca.current?.focus({ preventScroll: true });
  }, [passo]);
  return (
    <>
      {!noFim && <Etapas etapas={etapas} />}
      <div className="contentor pt-8 md:pt-10">
        {acima && <div className="mb-6">{acima}</div>}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between md:mb-8">
          <div className="sobre-estrada min-w-0">
            {noFim && ferramenta && <EtiquetaConsulta {...ferramenta} className="mb-3" />}
            <h1 ref={cabeca} tabIndex={-1} className="text-3xl font-bold tracking-tight text-balance outline-none md:text-4xl">{titulo}</h1>
            <p className="mt-2 text-lg text-muted-foreground">{texto}</p>
            {numero && <NumeroConsulta numero={numero} />}
          </div>
          {lado && <div className="shrink-0">{lado}</div>}
        </div>
        {children}
      </div>
    </>
  );
}
