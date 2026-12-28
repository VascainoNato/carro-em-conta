import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { Barra } from "@/types/ecra.types";

export function GraficoBarras({ titulo, legenda, barras }: { titulo: string; legenda?: string; barras: Barra[] }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <ul className="grid flex-1 grid-cols-[auto_1fr] content-evenly items-center gap-x-3 gap-y-1.5 text-sm">
        {barras.map((b) => (
          <li key={b.id} className="group relative col-span-2 grid grid-cols-subgrid items-center">
            <span className={`tabular-nums ${b.destaque ? "font-medium" : "text-muted-foreground"}`}>{b.rotulo}</span>
            {/* O espaço à direita fica reservado para o valor da barra mais comprida. */}
            <span className="flex items-center gap-2 pr-20">
              <span aria-hidden className={`h-5 min-w-0.5 shrink-0 rounded-r-sm ${b.destaque ? "bg-chart-1" : "bg-chart-1/40"}`} style={{ width: `${b.largura}%` }} />
              <span className="whitespace-nowrap tabular-nums">{b.valor}</span>
            </span>
            <span className="pointer-events-none absolute right-0 bottom-full z-10 hidden rounded-md border bg-popover px-2 py-1 text-xs shadow-sm group-hover:block">
              {b.rotulo}: {b.detalhe}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
