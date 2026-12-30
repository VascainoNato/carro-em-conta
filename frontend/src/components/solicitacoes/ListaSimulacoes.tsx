import Link from "next/link";
import { Button } from "@/components/ui/button";

interface Props { simulacoes: { id: string; numero: string; valor: string; quando: string; href: string }[]; ocupado: boolean; usar: (id: string) => void }

/** As simulações que a pessoa já fez para um pedido. Só a loja as vê. */
export function ListaSimulacoes({ simulacoes, ocupado, usar }: Props) {
  if (!simulacoes.length) return null;
  return (
    <section aria-labelledby="simulacoes" className="mt-4">
      <h3 id="simulacoes" className="font-heading font-semibold">As suas simulações</h3>
      <p className="text-sm text-muted-foreground">O cliente não as vê. Ao usar uma, a loja começa a responder ao pedido.</p>
      <ul className="mt-2 divide-y rounded-lg border">{simulacoes.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3">
          <div className="min-w-0"><Link href={s.href} className="foco inline-flex min-h-11 items-center rounded-sm font-heading text-lg font-bold text-primary tabular-nums hover:underline" aria-label={`Abrir a simulação ${s.numero}: ${s.valor}`}>{s.valor}</Link><p className="text-sm text-muted-foreground">{s.numero} · {s.quando}</p></div>
          <Button variant="outline" className="h-11 px-4 text-base" disabled={ocupado} onClick={() => usar(s.id)} aria-label={`Usar a simulação ${s.numero}`}>Usar esta</Button>
        </li>
      ))}</ul>
    </section>
  );
}
