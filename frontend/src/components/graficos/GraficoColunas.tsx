import { Carro } from "@/components/cenas/Carro";
import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { VistaGrafico } from "@/types/ecra.types";

/** Colunas da esquerda para a direita, para o que segue a ordem do tempo. Ficam à beira da estrada, e o carro está na ponta, num espaço só dele, para nunca tapar um valor. */
export function GraficoColunas({ titulo, legenda, barras }: VistaGrafico) {
  const comDestaque = barras.some((b) => b.destaque);
  return (
    <figure className="@container flex min-w-0 flex-col justify-between gap-3">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <div className="relative flex min-h-52 flex-1 flex-col">
        {/* Num espaço estreito, as colunas ocupam a largura toda e o carro não aparece. */}
        <ul className="grid flex-1 auto-cols-fr grid-flow-col gap-1 text-center text-xs tabular-nums sm:text-sm @md:pr-15">
          {barras.map((b) => {
            const forte = b.destaque || !comDestaque;
            return (
              <li key={b.id} title={`${b.rotulo}: ${b.valor}, ${b.detalhe}`} className="group flex min-w-0 flex-col">
                <span className="flex min-h-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className={`text-[0.6875rem] whitespace-nowrap ${forte ? "font-semibold" : "text-muted-foreground"}`}>{b.valor}</span>
                  <span aria-hidden className={`min-h-0.5 w-3/5 max-w-10 rounded-t-sm transition-colors group-hover:bg-marinho ${forte ? "bg-chart-1" : "bg-chart-1/40"}`} style={{ height: `${b.largura * 0.85}%` }} />
                </span>
                {/* O lugar da estrada, que passa por baixo de todas. */}
                <span aria-hidden className="h-3" />
                <span className={`mt-1.5 ${forte ? "font-semibold" : "text-muted-foreground"}`}>{b.rotulo}</span>
              </li>
            );
          })}
        </ul>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[1.375rem] sm:bottom-[1.625rem]">
          <span className="absolute right-0 bottom-3 hidden w-13 @md:block"><Carro /></span>
          <span className="flex h-3 items-center rounded-full bg-marinho px-2"><span className="quadro-estrada h-0.5 w-full" /></span>
        </span>
      </div>
    </figure>
  );
}
