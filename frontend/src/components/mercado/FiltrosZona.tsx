import { Search } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { useStore } from "zustand";
import { BarraFiltros } from "@/components/campos/BarraFiltros";
import { CampoLigado } from "@/components/campos/CampoLigado";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { useFiltrosZona } from "@/hooks/useFiltrosZona";
import { FormularioAtual } from "@/stores/formulario.store";

/** Começa fechado. Cada filtro liga-se com a roda, e só então mostra os campos. */
export function FiltrosZona() {
  const { loja, aberto, alternar, filtros, etiquetas, remover, limpar, comAlgo, erro } = useFiltrosZona();
  const id = useId(), form = useRef<HTMLFormElement>(null), falhas = useStore(loja, (s) => s.falhas);
  // Ao falhar, o cursor vai para o primeiro campo por corrigir.
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  return (
    <div className="flex flex-col gap-3">
      <BarraFiltros painel={id} aberto={aberto} alternar={alternar} etiquetas={etiquetas} remover={remover} />
      <div id={id} hidden={!aberto}>
        <FormularioAtual value={loja}>
          <form ref={form} noValidate aria-label="Filtros avançados" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); loja.getState().avancar(); }}>
            {erro && <p role="alert" className="text-destructive">{erro}</p>}
            <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtros.map((f) => <CampoLigado key={f.id} id={f.id} rotulo={f.rotulo} ligado={f.ligado}><div className={`grid items-start gap-3 ${f.lado ? "grid-cols-2" : ""}`}><ListaCampos campos={f.campos} /></div></CampoLigado>)}
            </div>
            <div className="flex flex-wrap gap-3 max-sm:*:flex-1">
              <Button type="submit" className="h-11 gap-2 px-5 text-base"><Search aria-hidden />Aplicar filtros</Button>
              <Button variant="outline" className="h-11 px-4 text-base" disabled={!comAlgo} onClick={limpar}>Limpar</Button>
            </div>
          </form>
        </FormularioAtual>
      </div>
    </div>
  );
}
