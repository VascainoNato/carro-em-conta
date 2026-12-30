import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { EtiquetaConsulta } from "@/components/consultas/SeloConsulta";
import { CaminhoPedido } from "@/components/solicitacoes/CaminhoPedido";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { buttonVariants } from "@/components/ui/button";
import { usePedidosPainel } from "@/hooks/useSolicitacoes";
import { formatarNumero } from "@/lib/formatar";
import { MEUS_PEDIDOS } from "@/lib/solicitacoes";

/** No painel de um particular: em que fase estão os pedidos a stands ou, sem nenhum, como se faz o primeiro. */
export function PedidosPainel() {
  const p = usePedidosPainel();
  if (!p) return null;
  return (
    <section aria-labelledby="pedidos-painel" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:gap-x-2">
        <h2 id="pedidos-painel" className="mr-auto text-xl font-bold tracking-tight max-sm:flex-1">Pedidos a stands</h2>
        {p.total > 0 && <Link href={MEUS_PEDIDOS} className={cn(buttonVariants({ variant: "ghost" }), "h-11 gap-2 px-3 text-base text-primary")}>Ver todos ({formatarNumero(p.total)})<ArrowRight aria-hidden className="size-4" /></Link>}
      </div>
      {p.linhas.length ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">{p.linhas.map((l) => (
          <li key={l.id} className="relative flex items-center gap-4 px-4 py-4 transition-colors hover:bg-secondary/60 md:px-5">
            <div className="grid min-w-0 flex-1 items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem]">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"><EtiquetaConsulta tipo={l.operacao} compacta /><span>{l.quando}</span></p>
                <h3 className="mt-1 text-lg leading-snug font-semibold tracking-tight wrap-anywhere"><Link href={l.href} className="foco rounded-sm after:absolute after:inset-0">{l.nome}</Link></h3>
              </div>
              <div className="min-w-0"><p className="font-medium wrap-anywhere">{l.resposta?.stand ?? l.espera}</p><div className="text-sm [&>span]:whitespace-normal"><SeloEstado {...(l.resposta?.fase ?? l.estado)} /></div></div>
              {l.resposta?.proposta && <p className="md:text-right"><span className="block text-sm text-muted-foreground">Proposta</span><strong className="block font-heading text-xl leading-tight font-bold tracking-tight tabular-nums">{l.resposta.proposta.preco}</strong></p>}
            </div>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-primary" />
          </li>
        ))}</ul>
      ) : (
        <div className="rounded-xl border bg-card p-5 md:p-6">
          <h3 className="text-lg font-semibold tracking-tight">Ainda não pediu propostas</h3>
          <p className="mt-1 mb-6 text-muted-foreground">Uma consulta pode dar um pedido aos stands da zona que escolher.</p>
          <CaminhoPedido />
        </div>
      )}
    </section>
  );
}
