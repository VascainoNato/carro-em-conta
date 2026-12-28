import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { Barra, Tom } from "@/types/ecra.types";

const FUNDOS: Record<Tom, string> = { bom: "bg-bom", atencao: "bg-sol", mau: "bg-mau" };

/** Um nome, um número e uma barra do tamanho certo. Em percurso, cada linha é uma paragem da mesma estrada, por ordem. */
export function GraficoFaixas({ titulo, legenda, barras, percurso }: { titulo: string; legenda?: string; barras: Barra[]; percurso?: boolean }) {
  return (
    <figure className="flex min-w-0 flex-col gap-4">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <ul className={`relative flex flex-col gap-5 ${percurso ? "pl-9" : ""}`}>
        {percurso && <span aria-hidden className="absolute inset-y-0 left-0 flex w-4 justify-center rounded-full bg-marinho"><span className="my-2 w-0.5 bg-[repeating-linear-gradient(var(--sol)_0_8px,transparent_8px_14px)]" /></span>}
        {barras.map((b) => (
          <li key={b.id} title={`${b.rotulo}: ${b.detalhe}`} className="relative">
            {percurso && <span aria-hidden className={`absolute top-0.5 -left-10 size-6 rounded-full border-4 border-marinho ring-2 ring-card ${b.tom ? FUNDOS[b.tom] : "bg-white"}`} />}
            <p className="flex items-baseline justify-between gap-4 leading-7"><span className="min-w-0 wrap-anywhere">{b.rotulo}</span><span className="shrink-0 tabular-nums"><strong className="font-heading text-lg font-bold">{b.valor}</strong>{b.parte && <span className="ml-2 inline-block w-11 text-right text-sm text-muted-foreground">{b.parte}</span>}</span></p>
            <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full min-w-1 rounded-full bg-chart-1" style={{ width: `${b.largura}%` }} /></span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
