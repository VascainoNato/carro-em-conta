import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { VistaGrafico } from "@/types/ecra.types";

/** Colunas da esquerda para a direita, para o que segue a ordem do tempo. */
export function GraficoColunas({ titulo, legenda, barras }: VistaGrafico) {
  return (
    <figure className="flex min-w-0 flex-col justify-between gap-3">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <ul className="grid auto-cols-fr grid-flow-col gap-1 text-center text-xs tabular-nums sm:text-sm">
        {barras.map((b) => (
          <li key={b.id} title={`${b.rotulo}: ${b.valor}, ${b.detalhe}`} className="flex min-w-0 flex-col gap-1">
            <span className="flex h-40 flex-col justify-end gap-1">
              <span className={`text-[0.6875rem] whitespace-nowrap ${b.destaque ? "font-semibold" : "text-muted-foreground"}`}>{b.valor}</span>
              <span aria-hidden className={`min-h-0.5 rounded-t-sm ${b.destaque ? "bg-chart-1" : "bg-chart-1/40"}`} style={{ height: `${b.largura * 0.85}%` }} />
            </span>
            <span className={b.destaque ? "font-semibold" : "text-muted-foreground"}>{b.rotulo}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
