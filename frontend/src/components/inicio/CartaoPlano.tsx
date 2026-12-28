import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { Carro } from "@/components/cenas/Carro";
import type { VistaPlano } from "@/lib/planos";

interface Props { plano: VistaPlano; /** A posição na lista: o carro chega mais longe na estrada em cada plano. */ lugar: number; href: string; botao: string; /** Quando se passa por cima ou se chega com o teclado. */ olhar: () => void }
const CARROS = ["text-[#e3e9f2]", "text-[#3f7be8]", "text-sol"];

/** Um plano, com o carro a chegar à estrada do topo. Cada plano anda mais depressa do que o anterior e o destaque é escuro (ver "plano" em globals.css). */
export function CartaoPlano({ plano: p, lugar, href, botao, olhar }: Props) {
  const forte = Boolean(p.destaque), suave = forte ? "text-marinho-texto" : "text-muted-foreground";
  return (
    <li style={{ "--i": lugar }} onPointerEnter={olhar} onFocus={olhar} className={`entra plano flex flex-col overflow-hidden rounded-2xl ${forte ? "plano-forte bg-marinho text-white shadow-xl ring-3 ring-sol md:max-lg:col-span-2" : "border bg-card shadow-sm lg:mt-8"}`}>
      {p.destaque && <p className="bg-sol px-4 py-1.5 text-center font-heading font-bold text-marinho">{p.destaque}</p>}
      <div aria-hidden className={`relative overflow-hidden px-5 pt-6 ${forte ? "bg-[#1b3558]" : "bg-marinho"}`}>
        <div className="plano-viagem" style={{ marginLeft: `${lugar * 22}%` }}><div className="plano-carro w-32"><Carro className={CARROS[lugar]} rodas="plano-roda" /></div></div>
        <div className="-mx-5 h-5 border-t-2 border-marinho-texto pt-2"><div className="plano-estrada h-0.5" /></div>
      </div>
      <div className="flex flex-1 flex-col p-5 md:p-6">
        <h3 className="text-2xl font-bold tracking-tight text-balance">{p.nome}</h3>
        <p className={`mt-1 ${suave}`}>{p.resumo}</p>
        {/* A chave muda com o preço, para o novo entrar a rolar. */}
        <div key={p.preco + p.conta} className="plano-preco mt-5">
          <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">{p.preco}{p.unidade && <span className={`ml-1 font-sans text-lg font-medium tracking-normal ${suave}`}>{p.unidade}</span>}</p>
          <p className={`mt-1 ${suave}`}>{p.conta}</p>
        </div>
        <ul className={`mt-5 mb-6 flex flex-col gap-2.5 border-t pt-5 ${forte ? "border-white/20" : ""}`}>
          {p.pontos.map((x) => (
            <li key={x.texto} className={`flex gap-2.5 ${x.tem ? "font-medium" : suave}`}>
              {x.tem ? <Check aria-hidden strokeWidth={3} className={`mt-1 size-4 shrink-0 ${forte ? "text-sol" : "text-primary"}`} /> : <Minus aria-hidden className="mt-1 size-4 shrink-0" />}{x.texto}
            </li>
          ))}
        </ul>
        <Link href={href} aria-label={`${botao}: ${p.nome}`}
          className={`mt-auto flex min-h-12 items-center justify-center rounded-lg px-4 text-lg font-semibold transition-colors outline-none focus-visible:ring-3 ${forte ? "bg-sol text-marinho hover:bg-[#ffd766] focus-visible:ring-white" : "border border-primary/50 text-primary hover:border-primary hover:bg-secondary focus-visible:ring-ring/50"}`}>
          {botao}
        </Link>
      </div>
    </li>
  );
}
