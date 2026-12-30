import { CircleCheck, MapPin, RotateCw } from "lucide-react";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { TopoEcra } from "@/components/base/TopoEcra";
import { PesquisaMapa } from "@/components/mapa/PesquisaMapa";
import { BarraPedidos } from "@/components/solicitacoes/BarraPedidos";
import { DistritosLoja } from "@/components/solicitacoes/DistritosLoja";
import { ListaPedidos } from "@/components/solicitacoes/ListaPedidos";
import { MapaPedidos } from "@/components/solicitacoes/MapaPedidos";
import { PedidoAberto } from "@/components/solicitacoes/PedidoAberto";
import { Button } from "@/components/ui/button";
import { useMapaPedidos } from "@/hooks/usePedidos";
import { estiloPagina } from "@/lib/cores";
import { plural } from "@/lib/formatar";

/** Os pedidos dos particulares, para quem os gere numa loja: os filtros e, à escolha, o mapa ou a lista. */
export function PedidosClientes() {
  const m = useMapaPedidos(), { dados } = m;
  const vazio = m.comFiltros ? "Nenhum pedido com estes filtros." : m.escolheu && m.lugar.zona && !dados?.distritos.includes(m.lugar.zona) ? "A loja não atende este distrito, por isso não recebe os pedidos daqui." : "Ainda não há pedidos novos nem em andamento. Quando chegar um, aparece aqui e no mapa.";
  return (
    <section aria-labelledby="pedidos" className="flex min-w-0 flex-col gap-5" style={{ ...estiloPagina("mercado"), color: undefined }}>
      <TopoEcra id="pedidos" titulo="Solicitações" texto="Particulares que querem propostas de stands para comprar ou vender um veículo." acoes={dados && <PlacaAcao largo icone={<MapPin aria-hidden />} aoCarregar={m.editarDistritos}>Distritos que atendo ({dados.distritos.length})</PlacaAcao>}>
        {dados && <BarraPedidos m={m} />}
      </TopoEcra>
      <div role="status" className={m.aviso ? "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{m.aviso && <><CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />{m.aviso.texto}{m.aviso.desfazer && <button type="button" onClick={m.aviso.desfazer} className="foco cursor-pointer rounded-sm font-semibold text-primary underline">Desfazer</button>}</>}</div>
      {m.erro ? <div role="alert" className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 md:p-6"><p>Não foi possível carregar as solicitações. {m.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={m.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : !dados ? <div role="status" className="motion-safe:animate-pulse"><span className="sr-only">A carregar as solicitações…</span><span aria-hidden className="block h-96 rounded-xl border bg-card" /></div>
        : (
          <div aria-busy={m.aMudar} className={`flex min-w-0 flex-col gap-4 transition-opacity ${m.aMudar ? "opacity-60" : ""}`}>
            {m.vista === "lista" ? <ListaPedidos lugar={m.lugarDaLista} filtros={m.filtros} vazio={vazio} verTudo={m.verTudo} />
              : <><div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div className="w-full sm:max-w-sm"><PesquisaMapa irPara={m.irPara} /></div><p role="status" className="text-muted-foreground">{dados.total ? plural(dados.total, "pedido no mapa", "pedidos no mapa") : vazio}</p></div><MapaPedidos m={m} dados={dados} /></>}
          </div>
        )}
      <PedidoAberto />
      <DistritosLoja zonas={dados?.zonas ?? []} />
    </section>
  );
}
