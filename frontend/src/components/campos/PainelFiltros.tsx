import { Search } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import { BarraFiltros } from "@/components/campos/BarraFiltros";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { FormularioAtual, type LojaFormulario } from "@/stores/formulario.store";
import type { CampoFormulario, CampoTexto } from "@/types/ecra.types";

interface Props<E> {
  loja: LojaFormulario; aberto: boolean; alternar: () => void; etiquetas: E[]; remover: (e: E) => void; limpar: () => void; /** Há alguma coisa para limpar. */ comAlgo: boolean;
  /** Quantos resultados há, se já se filtrou. */ resultado: string; intervalos: { id: string; legenda: string; campos: (CampoTexto | CampoFormulario)[] }[]; /** Ao lado do botão. */ acoes?: ReactNode; /** Os outros campos, por cima dos intervalos. */ children: ReactNode;
}
/** Os filtros avançados de uma lista. Começa fechado. Fechado, mostra os filtros em uso, e cada um remove-se ali mesmo. */
export function PainelFiltros<E extends { id: string; texto: string }>({ loja, aberto, alternar, etiquetas, remover, limpar, comAlgo, resultado, intervalos, acoes, children }: Props<E>) {
  const id = useId(), form = useRef<HTMLFormElement>(null), falhas = useStore(loja, (s) => s.falhas);
  // Ao falhar, o cursor vai para o primeiro campo por corrigir.
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  return (
    <div className="flex w-full flex-col gap-3">
      <BarraFiltros painel={id} aberto={aberto} alternar={alternar} etiquetas={etiquetas} remover={remover}>
        {etiquetas.length > 0 && <p role="status" className="text-muted-foreground">{resultado}</p>}
        {acoes}
      </BarraFiltros>
      <div id={id} hidden={!aberto}>
        <FormularioAtual value={loja}>
          <form ref={form} noValidate aria-label="Filtros avançados" className="flex flex-col gap-5 rounded-xl border bg-card p-4 md:p-5" onSubmit={(e) => { e.preventDefault(); loja.getState().avancar(); }}>
            {children}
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
