import { ChevronRight } from "lucide-react";
import { Paginacao } from "@/components/base/Paginacao";
import { Placa } from "@/components/base/Placa";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { Button } from "@/components/ui/button";
import { useListaPedidos } from "@/hooks/usePedidos";
import { CONCELHOS } from "@/lib/mapa";
import type { FiltroPedidos, LugarMapa, VistaPedido } from "@/types/pedido.types";

function LinhaPedido({ pedido: p }: { pedido: VistaPedido }) {
  return (
    <>
      <span className="grid min-w-0 flex-1 items-center gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><span aria-hidden className="text-xs"><Placa texto={p.marca} /></span><span className="font-heading text-lg leading-snug font-semibold wrap-anywhere">{p.nome}</span></span>
          <span className="mt-2 flex flex-wrap gap-2">{[p.quer, ...p.etiquetas].map((t) => <span key={t} className="rounded-md bg-muted px-2 py-1 text-sm">{t}</span>)}</span>
        </span>
        <span className="min-w-0"><span className="block font-medium wrap-anywhere">{[p.cliente, p.onde].filter(Boolean).join(" · ")}</span><span className="block text-sm text-muted-foreground">{p.distancia}</span></span>
        <span className="min-w-0 text-sm [&>span:first-child]:whitespace-normal"><SeloEstado {...p.situacao} /><span className="block text-muted-foreground">{[p.quando, p.aberto && p.responsavel].filter(Boolean).join(" · ")}</span></span>
      </span>
      {p.aberto && <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
    </>
  );
}

/** Os mesmos pedidos do mapa, em linhas, os mais recentes primeiro. */
export function ListaPedidos({ lugar, filtros, vazio, verTudo }: { lugar: LugarMapa; filtros: FiltroPedidos; vazio: string; /** Os de todos os distritos. */ verTudo: () => void }) {
  const { linhas, abrir, erro, repetir, paginacao } = useListaPedidos(lugar, filtros), onde = lugar.concelho ? CONCELHOS[lugar.concelho].nome : lugar.zona ?? "todos os distritos";
  return (
    <section aria-labelledby="pedidos-lista" className="min-w-0">
      <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h2 id="pedidos-lista" aria-live="polite" className="scroll-mt-24 text-lg font-bold tracking-tight">Pedidos: {onde}</h2>
        {(lugar.zona || lugar.concelho) && <button type="button" onClick={verTudo} className="foco min-h-11 cursor-pointer rounded-md px-2 font-medium text-primary hover:underline">Ver todos</button>}
      </div>
      {erro ? <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
        : !linhas ? <p role="status" className="text-muted-foreground">A carregar…</p>
        : !linhas.length ? <p className="rounded-xl border bg-card p-5">{vazio}</p>
        : <><ul className="divide-y overflow-hidden rounded-xl border bg-card">{linhas.map((p) => (
          <li key={p.id}>{p.aberto ? <button type="button" onClick={() => abrir(p.id)} className="foco flex w-full cursor-pointer items-center gap-3 p-4 text-left transition-colors hover:bg-muted/60 md:px-5"><LinhaPedido pedido={p} /></button> : <div className="flex items-center gap-3 p-4 md:px-5"><LinhaPedido pedido={p} /></div>}</li>
        ))}</ul><Paginacao {...paginacao} nome="pedidos" inicio="pedidos-lista" /></>}
    </section>
  );
}
