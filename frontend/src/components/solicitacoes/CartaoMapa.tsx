import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Placa } from "@/components/base/Placa";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/formatar";
import type { VistaPedido } from "@/types/pedido.types";

/** Por cima do mapa: o pedido do pin em que se carregou. Se houver vários no mesmo sítio, ficam todos aqui. */
export function CartaoMapa({ pedidos, abrir, fechar }: { pedidos: VistaPedido[]; abrir: (id: string) => void; fechar: () => void }) {
  const cartao = useRef<HTMLElement>(null), quais = pedidos.map((p) => p.id).join();
  // Quem carregou no pin com o teclado continua aqui, e volta ao pin ao fechar.
  useEffect(() => { if (!quais) return; const antes = document.activeElement as HTMLElement | null; cartao.current?.focus({ preventScroll: true }); return () => { if (antes?.isConnected) antes.focus({ preventScroll: true }); }; }, [quais]);
  if (!pedidos.length) return null;
  const varios = pedidos.length > 1;
  return (
    <section ref={cartao} tabIndex={-1} aria-label={varios ? "Pedidos neste sítio" : "Pedido escolhido"} onKeyDown={(e) => { if (e.key === "Escape") fechar(); }}
      className="absolute inset-x-3 bottom-3 z-10 flex max-h-[min(24rem,calc(100%-5rem))] flex-col rounded-xl border bg-card shadow-lg outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 sm:right-auto sm:w-96">
      <button type="button" aria-label="Fechar o cartão" onClick={fechar} className="foco absolute top-1 right-1 z-1 flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"><X aria-hidden className="size-5" /></button>
      {varios && <h3 className="border-b py-3 pr-12 pl-4 font-heading font-bold">{plural(pedidos.length, "pedido", "pedidos")} neste sítio</h3>}
      <ul className="divide-y overflow-y-auto overscroll-contain">{pedidos.map((p) => (
        <li key={p.id} className="p-4">
          <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${varios ? "" : "pr-9"}`}><span aria-hidden className="text-xs"><Placa texto={p.marca} /></span><span className="text-sm"><SeloEstado {...p.situacao} /></span></p>
          <p className="mt-2 font-heading text-lg leading-snug font-bold tracking-tight wrap-anywhere">{p.nome}</p>
          <p className="text-muted-foreground">{[p.cliente, p.quer, p.onde].filter(Boolean).join(" · ")}</p>
          {p.aproximado && <p className="mt-1 text-sm text-muted-foreground">{p.aproximado}</p>}
          {p.aberto ? <Button className="mt-3 h-11 w-full px-4 text-base" aria-label={varios ? `Ver o pedido: ${p.nome}` : undefined} onClick={() => abrir(p.id)}>Ver o pedido</Button> : <p className="mt-2 text-sm text-muted-foreground">Pedido {p.quando}. Já não se pode abrir.</p>}
        </li>
      ))}</ul>
    </section>
  );
}
