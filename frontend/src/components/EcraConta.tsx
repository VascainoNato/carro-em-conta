import { useEffect, useRef, type ReactNode } from "react";
import { PlacaDirecao } from "@/components/PlacaDirecao";

interface Props {
  cena: ReactNode; /** Para onde se volta. Sem isto, não há placa. */ voltar?: string; /** Volta sempre a "voltar", mesmo que a pessoa tenha vindo de outra página. */ fixo?: boolean;
  etapas?: ReactNode; icone?: ReactNode; titulo: string; texto: ReactNode; children: ReactNode;
}

/** O ecrã de entrar e de criar conta: a cena de um lado e o que há a fazer do outro. No telemóvel, a cena fica por cima. */
export function EcraConta({ cena, voltar, fixo, etapas, icone, titulo, texto, children }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const cabeca = useRef<HTMLHeadingElement>(null);
  const anterior = useRef(titulo);
  // Ao mudar de passo, o ecrã volta ao topo e o leitor de ecrã lê o novo título, a não ser que já se esteja num campo.
  useEffect(() => {
    if (anterior.current === titulo) return;
    anterior.current = titulo;
    window.scrollTo(0, 0);
    if (!caixa.current?.contains(document.activeElement)) cabeca.current?.focus({ preventScroll: true });
  }, [titulo]);
  return (
    <div className="grid flex-1 bg-card max-lg:grid-rows-[auto_1fr] lg:grid-cols-2">
        <div className="relative flex flex-col">
          {cena}
          {voltar && <div className="absolute top-3 left-4 sm:left-6 lg:top-6 lg:left-8"><PlacaDirecao href={voltar} texto="Voltar" voltar={fixo ? "fixo" : true} /></div>}
        </div>
        <div className="flex flex-col px-4 py-6 sm:px-6 lg:px-16 lg:py-8">
          {etapas && <div className="mx-auto mb-8 w-full max-w-md">{etapas}</div>}
          <div ref={caixa} className={`mx-auto w-full max-w-md lg:my-auto ${etapas ? "" : "pt-2 lg:pt-0"}`}>
            {/* Cada passo aparece devagar, no lugar do anterior. */}
            <div key={titulo} className="passo-conta">
              {icone && <span aria-hidden className="mb-5 flex size-14 items-center justify-center rounded-lg bg-secondary text-primary [&_svg]:size-7">{icone}</span>}
              <h1 ref={cabeca} tabIndex={-1} className="text-3xl font-bold tracking-tight text-balance outline-none md:text-4xl">{titulo}</h1>
              <p className="mt-3 text-lg text-muted-foreground">{texto}</p>
              {children}
            </div>
          </div>
        </div>
      </div>
  );
}
