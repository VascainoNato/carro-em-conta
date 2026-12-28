import { Carro } from "@/components/cenas/Carro";
import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { VistaLinha } from "@/types/ecra.types";

/** Um preço ao longo do tempo, por cima de uma estrada. O carro está na ponta, num espaço só dele, para nunca tapar a linha. */
export function GraficoLinha({ titulo, linha, colunas = ["Dia", "Preço", "Anúncios"] }: { titulo: string; linha: VistaLinha; /** Os nomes na tabela. */ colunas?: [string, string, string] }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <LegendaGrafico titulo={titulo} />
      <div className="grid grid-cols-[auto_1fr] gap-x-3 pt-2">
        <div className="relative w-16 text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
          {linha.eixo.map((e) => <span key={e.rotulo} className="absolute right-0 -translate-y-1/2" style={{ top: `${e.y}%` }}>{e.rotulo}</span>)}
        </div>
        <div className="relative h-44" aria-hidden>
          {linha.eixo.slice(1).map((e) => <div key={e.rotulo} className="absolute inset-x-0 border-t border-dashed" style={{ top: `${e.y}%` }} />)}
          <span className="absolute right-0 bottom-0 w-13"><Carro /></span>
          <div className="absolute inset-y-0 right-15 left-0">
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
        </div>
        <div className="col-start-2 flex h-3 items-center rounded-full bg-marinho px-2" aria-hidden><span className="quadro-estrada h-0.5 w-full" /></div>
        <div className="col-start-2 mt-1.5 flex pr-15 justify-between text-xs text-muted-foreground" aria-hidden>
          <span>{linha.inicio}</span>
          <span>{linha.fim}</span>
        </div>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer py-1 text-muted-foreground">Ver em tabela</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead><tr className="border-b text-left">{colunas.map((c) => <th key={c} className="py-1 font-medium">{c}</th>)}</tr></thead>
          <tbody>
            {linha.pontos.map((p) => <tr key={p.id} className="border-b"><td className="py-1">{p.rotulo}</td><td>{p.valor}</td><td>{p.detalhe}</td></tr>)}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
