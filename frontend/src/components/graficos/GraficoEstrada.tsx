import { Carro } from "@/components/cenas/Carro";
import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { VistaLinha } from "@/types/ecra.types";

/** Contagens ao longo do tempo: uma coluna por dia, semana ou mês, à beira de uma estrada direita. O carro está no dia de hoje, numa ponta só dele, para nunca tapar um valor. */
export function GraficoEstrada({ titulo, legenda, linha, colunas }: { titulo: string; legenda?: string; linha: VistaLinha; /** Os nomes na tabela. */ colunas: [string, string, string] }) {
  return (
    <figure className="flex h-full min-w-0 flex-col gap-3">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <div aria-hidden className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 pt-2">
        <div className="relative min-w-6 text-right text-xs text-muted-foreground tabular-nums">{linha.eixo.map((e) => <span key={e.rotulo} className="absolute right-0 -translate-y-1/2" style={{ top: `${e.y}%` }}>{e.rotulo}</span>)}</div>
        <div className="relative min-h-44">
          {linha.eixo.slice(1).map((e) => <div key={e.rotulo} className="absolute inset-x-0 border-t border-dashed" style={{ top: `${e.y}%` }} />)}
          <div className="absolute inset-y-0 right-15 left-0 flex items-end">
            {linha.pontos.map((p) => (
              <div key={p.id} className="group relative flex h-full flex-1 items-end justify-center">
                <span className="w-3/5 max-w-7 rounded-t-sm bg-chart-1 transition-colors group-hover:bg-marinho" style={{ height: `${100 - p.y}%` }} />
                <span className="pointer-events-none absolute z-10 mb-1 hidden rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap shadow-sm group-hover:block" style={{ bottom: `${100 - p.y}%`, left: `${p.x}%`, transform: `translateX(-${p.x}%)` }}><strong className="font-semibold">{p.valor}</strong> · {p.rotulo} · {p.detalhe}</span>
              </div>
            ))}
          </div>
          <span className="absolute right-0 bottom-0 w-13"><Carro /></span>
        </div>
        <div className="col-start-2 flex h-3 items-center rounded-full bg-marinho px-2"><span className="quadro-estrada h-0.5 w-full" /></div>
        <div className="col-start-2 mt-1.5 flex justify-between text-xs text-muted-foreground"><span>{linha.inicio}</span><span>{linha.fim}</span></div>
      </div>
      <details className="text-sm">
        <summary className="foco w-fit cursor-pointer rounded-sm py-1 text-muted-foreground">Ver em tabela</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead><tr className="border-b text-left">{colunas.map((c) => <th key={c} className="py-1 font-medium">{c}</th>)}</tr></thead>
          <tbody>{linha.pontos.map((p) => <tr key={p.id} className="border-b"><td className="py-1">{p.rotulo}</td><td>{p.valor}</td><td>{p.detalhe}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
