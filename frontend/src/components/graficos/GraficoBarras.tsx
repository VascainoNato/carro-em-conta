import { BarraEstrada } from "@/components/graficos/BarraEstrada";
import { LegendaGrafico } from "@/components/graficos/LegendaGrafico";
import type { Barra } from "@/types/ecra.types";

const NORMAL = "text-sol", APAGADA = "text-[#c3cddb]";

/** Cada barra é uma estrada e o carro para no valor. Se houver uma em destaque, só o carro dela é amarelo. Com uma cor própria, todos a têm, e o destaque vê-se no texto. */
export function GraficoBarras({ titulo, legenda, barras, cor }: { titulo: string; legenda?: string; barras: Barra[]; /** A cor deste carro, onde se comparam vários. */ cor?: string }) {
  const comDestaque = barras.some((b) => b.destaque);
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <LegendaGrafico titulo={titulo} legenda={legenda} />
      <ul className="flex flex-1 flex-col justify-between gap-3">
        {barras.map((b) => {
          const forte = b.destaque || !comDestaque;
          return (
            <li key={b.id} title={`${b.rotulo}: ${b.detalhe}`} data-destaque={(comDestaque && b.destaque) || undefined}>
              <p className={`flex items-baseline justify-between gap-4 leading-6 tabular-nums ${forte ? "" : "text-muted-foreground"}`}>
                <span className={`min-w-0 ${comDestaque && b.destaque ? "font-semibold" : ""}`}>{b.rotulo}</span>
                <span className={`shrink-0 font-heading ${forte ? "font-bold" : "font-medium"}`}>{b.valor}</span>
              </p>
              <BarraEstrada largura={b.largura} cor={cor ?? (forte ? NORMAL : APAGADA)} />
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
