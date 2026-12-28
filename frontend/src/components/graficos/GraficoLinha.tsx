import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { VistaLinha } from "@/types/ecra.types";

export function GraficoLinha({ titulo, linha }: { titulo: string; linha: VistaLinha }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <LegendaGrafico titulo={titulo} />
      <div className="grid grid-cols-[auto_1fr] gap-x-3 pt-2">
        <div className="relative w-16 text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
          {linha.eixo.map((e) => <span key={e.rotulo} className="absolute right-0 -translate-y-1/2" style={{ top: `${e.y}%` }}>{e.rotulo}</span>)}
        </div>
        <div className="relative h-44" aria-hidden>
          {linha.eixo.map((e) => <div key={e.rotulo} className="absolute inset-x-0 border-t" style={{ top: `${e.y}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <path d={linha.caminho} fill="none" className="stroke-chart-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="absolute size-2.5 -translate-1/2 rounded-full bg-chart-1 ring-2 ring-background" style={{ left: `${linha.ultimo.x}%`, top: `${linha.ultimo.y}%` }} />
          <div className="absolute inset-0 flex">
            {linha.pontos.map((p) => (
              <div key={p.id} className="group flex-1">
                <div className="absolute inset-y-0 hidden border-l border-muted-foreground group-hover:block" style={{ left: `${p.x}%` }} />
                <div className="absolute hidden size-2.5 -translate-1/2 rounded-full bg-chart-1 ring-2 ring-background group-hover:block" style={{ left: `${p.x}%`, top: `${p.y}%` }} />
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap shadow-sm group-hover:block"
                  style={{ left: `${p.x}%`, transform: `translateX(-${p.x}%)` }}>
                  <strong className="font-semibold">{p.valor}</strong> · {p.rotulo} · {p.detalhe}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="col-start-2 mt-2 flex justify-between text-xs text-muted-foreground" aria-hidden>
          <span>{linha.inicio}</span>
          <span>{linha.fim}</span>
        </div>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer py-1 text-muted-foreground">Ver em tabela</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead><tr className="border-b text-left"><th className="py-1 font-medium">Dia</th><th className="font-medium">Preço</th><th className="font-medium">Anúncios</th></tr></thead>
          <tbody>
            {linha.pontos.map((p) => <tr key={p.id} className="border-b"><td className="py-1">{p.rotulo}</td><td>{p.valor}</td><td>{p.detalhe}</td></tr>)}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
