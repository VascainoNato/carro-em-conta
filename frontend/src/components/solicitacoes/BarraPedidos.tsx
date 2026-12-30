import { List, Map } from "lucide-react";
import { EscolhaVarios } from "@/components/campos/EscolhaVarios";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { PainelFiltros } from "@/components/campos/PainelFiltros";
import { Button } from "@/components/ui/button";
import { useFiltrosPedidos } from "@/hooks/useFiltrosPedidos";
import type { useMapaPedidos } from "@/hooks/usePedidos";
import { SITUACOES } from "@/lib/filtrosPedidos";
import { plural } from "@/lib/formatar";

/** Que pedidos se veem, e se é no mapa ou numa lista. */
export function BarraPedidos({ m }: { m: ReturnType<typeof useMapaPedidos> }) {
  const { situacao, escolhas, ...painel } = useFiltrosPedidos(m.filtros, m.dados?.marcas ?? [], m.filtrar), emLista = m.vista === "lista";
  return (
    <PainelFiltros {...painel} resultado={m.aMudar ? "A procurar…" : plural(m.dados?.total ?? 0, "pedido encontrado", "pedidos encontrados")}
      acoes={<Button variant="outline" className="h-11 gap-2 bg-card px-4 text-base sm:ml-auto" onClick={() => m.verVista(emLista ? "mapa" : "lista")}>{emLista ? <Map aria-hidden /> : <List aria-hidden />}{emLista ? "Ver no mapa" : "Ver em lista"}</Button>}>
      <div>
        <EscolhaVarios legenda="Situação" opcoes={SITUACOES} valores={situacao.valores} alternar={situacao.alternar} />
        {situacao.erro ? <p role="alert" className="mt-2 text-sm text-destructive">{situacao.erro}</p> : <p className="mt-2 text-sm text-muted-foreground">Junte as que quiser. As antigas só aparecem se as marcar.</p>}
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4"><ListaCampos campos={escolhas} /></div>
    </PainelFiltros>
  );
}
