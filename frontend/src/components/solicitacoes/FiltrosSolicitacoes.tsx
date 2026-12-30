import { Search } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { useStore } from "zustand";
import { BarraFiltros } from "@/components/campos/BarraFiltros";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { useFiltrosSolicitacoes } from "@/hooks/useFiltrosSolicitacoes";
import { plural } from "@/lib/formatar";
import { FormularioAtual } from "@/stores/formulario.store";
import type { FiltroSolicitacoes } from "@/types/solicitacao.types";

/** Os filtros do histórico, com o mesmo aspeto dos das consultas: fechado, mostra os que estão em uso. */
export function FiltrosSolicitacoes({ emUso, encontradas, aProcurar }: { emUso: FiltroSolicitacoes; encontradas: number; aProcurar: boolean }) {
  const { loja, aberto, alternar, escolhas, datas, etiquetas, remover, limpar, comAlgo } = useFiltrosSolicitacoes(emUso), id = useId(), form = useRef<HTMLFormElement>(null), falhas = useStore(loja, (s) => s.falhas);
  // Ao falhar, o cursor vai para o primeiro campo por corrigir.
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  return (
    <div className="flex w-full flex-col gap-3">
      <BarraFiltros painel={id} aberto={aberto} alternar={alternar} etiquetas={etiquetas} remover={remover}>
        {etiquetas.length > 0 && <p role="status" className="text-muted-foreground">{aProcurar ? "A procurar…" : plural(encontradas, "solicitação encontrada", "solicitações encontradas")}</p>}
      </BarraFiltros>
      <div id={id} hidden={!aberto}>
        <FormularioAtual value={loja}>
          <form ref={form} noValidate aria-label="Filtros avançados" className="flex flex-col gap-5 rounded-xl border bg-card p-4 md:p-5" onSubmit={(e) => { e.preventDefault(); loja.getState().avancar(); }}>
            <div className="grid items-end gap-x-6 gap-y-5 xl:grid-cols-2">
              <div className="grid items-start gap-4 sm:grid-cols-2"><ListaCampos campos={escolhas} /></div>
              <fieldset className="min-w-0"><legend className="mb-1.5 font-heading font-semibold">Data do pedido</legend><div className="grid items-start gap-3 min-[24rem]:grid-cols-2"><ListaCampos campos={datas} /></div></fieldset>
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
