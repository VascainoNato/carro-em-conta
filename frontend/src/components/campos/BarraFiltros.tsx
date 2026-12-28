import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props<E> { /** O id do painel que o botão abre. */ painel: string; aberto: boolean; alternar: () => void; /** Uma por filtro em uso. */ etiquetas: E[]; remover: (e: E) => void; children?: ReactNode }

/** O botão dos filtros avançados e os que estão em uso. Cada um remove-se ali mesmo, com o painel fechado. */
export function BarraFiltros<E extends { id: string; texto: string }>({ painel, aberto, alternar, etiquetas, remover, children }: Props<E>) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" className="h-11 gap-2 bg-card px-4 text-base" aria-expanded={aberto} aria-controls={painel} onClick={alternar}>
        <SlidersHorizontal aria-hidden />Filtros avançados
        {etiquetas.length > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold text-primary-foreground tabular-nums"><span aria-hidden>{etiquetas.length}</span><span className="sr-only">({etiquetas.length} em uso)</span></span>}
        <ChevronDown aria-hidden className={`transition-transform motion-reduce:transition-none ${aberto ? "rotate-180" : ""}`} />
      </Button>
      {etiquetas.map((e) => (
        <button key={e.id} type="button" onClick={() => remover(e)} aria-label={`Remover o filtro ${e.texto}`}
          className="foco flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-lg bg-secondary px-3 text-left text-sm font-medium text-secondary-foreground transition-colors hover:bg-primary/15"><span className="wrap-anywhere">{e.texto}</span><X aria-hidden className="size-4 shrink-0" /></button>
      ))}
      {children}
    </div>
  );
}
