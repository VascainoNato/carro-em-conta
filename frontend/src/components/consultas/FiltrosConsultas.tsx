import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { useStore } from "zustand";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { useFiltrosConsultas } from "@/hooks/useFiltrosConsultas";
import { plural } from "@/lib/formatar";
import { FormularioAtual } from "@/stores/formulario.store";
import type { FiltrosAvancados } from "@/types/consulta.types";

interface Props { emUso: FiltrosAvancados; filtrar: (f: FiltrosAvancados) => void; /** Quantas consultas os cumprem. */ encontradas: number; aProcurar: boolean }

/** Começa fechado. Fechado, mostra os filtros em uso, e cada um remove-se ali mesmo. */
export function FiltrosConsultas({ emUso, filtrar, encontradas, aProcurar }: Props) {
  const { loja, aberto, alternar, gerais, intervalos, etiquetas, remover, limpar, comAlgo } = useFiltrosConsultas(emUso, filtrar);
  const id = useId(), form = useRef<HTMLFormElement>(null), falhas = useStore(loja, (s) => s.falhas);
  // Ao falhar, o cursor vai para o primeiro campo por corrigir.
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="h-11 gap-2 bg-card px-4 text-base" aria-expanded={aberto} aria-controls={id} onClick={alternar}>
          <SlidersHorizontal aria-hidden />Filtros avançados
          {etiquetas.length > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold text-primary-foreground tabular-nums"><span aria-hidden>{etiquetas.length}</span><span className="sr-only">({etiquetas.length} em uso)</span></span>}
          <ChevronDown aria-hidden className={`transition-transform motion-reduce:transition-none ${aberto ? "rotate-180" : ""}`} />
        </Button>
        {etiquetas.map((e) => (
          <button key={e.id} type="button" onClick={() => remover(e)} aria-label={`Remover o filtro ${e.texto}`}
            className="foco flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-lg bg-secondary px-3 text-left text-sm font-medium text-secondary-foreground transition-colors hover:bg-primary/15"><span className="wrap-anywhere">{e.texto}</span><X aria-hidden className="size-4 shrink-0" /></button>
        ))}
        {etiquetas.length > 0 && <p role="status" className="text-muted-foreground">{aProcurar ? "A procurar…" : plural(encontradas, "consulta encontrada", "consultas encontradas")}</p>}
      </div>
      <div id={id} hidden={!aberto}>
        <FormularioAtual value={loja}>
          <form ref={form} noValidate aria-label="Filtros avançados" className="flex flex-col gap-5 rounded-xl border bg-card p-4 md:p-5" onSubmit={(e) => { e.preventDefault(); loja.getState().avancar(); }}>
            <div className="grid items-start gap-4 md:grid-cols-3"><ListaCampos campos={gerais} /></div>
            <div className="grid gap-x-6 gap-y-5 border-t pt-5 sm:grid-cols-2 xl:grid-cols-3">
              {intervalos.map((i) => (
                <fieldset key={i.id} className="min-w-0">
                  <legend className="mb-1.5 font-heading font-semibold">{i.legenda}</legend>
                  <div className={`grid items-start gap-3 ${i.id === "data" ? "min-[24rem]:grid-cols-2" : "grid-cols-2"}`}><ListaCampos campos={i.campos} /></div>
                </fieldset>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 border-t pt-4 max-sm:*:flex-1">
              <Button type="submit" className="h-11 gap-2 px-5 text-base"><Search aria-hidden />Aplicar filtros</Button>
              <Button variant="outline" className="h-11 px-4 text-base" disabled={!comAlgo} onClick={limpar}>Limpar</Button>
            </div>
          </form>
        </FormularioAtual>
      </div>
    </div>
  );
}
