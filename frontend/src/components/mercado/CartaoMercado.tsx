import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { IconeMercado } from "@/components/base/IconesFerramenta";
import { MERCADO, useCartaoZona } from "@/hooks/useZona";
import { estiloPagina } from "@/lib/cores";

/** No painel de quem gere uma loja: três modelos da zona e o caminho para o resto. */
export function CartaoMercado() {
  const c = useCartaoZona();
  if (!c?.linhas.length) return null;
  return (
    <section aria-labelledby="cartao-mercado" className="rounded-xl border bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-4"><IconeMercado className="size-9 shrink-0" style={estiloPagina("mercado")} /><div><h2 id="cartao-mercado" className="text-lg font-bold tracking-tight">Mercado da zona: {c.zona}</h2><p className="text-muted-foreground">{c.nome}</p></div></div>
        <Link href={MERCADO} className="foco flex min-h-11 items-center gap-2 rounded-sm font-medium text-primary hover:underline">Ver o mercado<ArrowRight aria-hidden className="size-4" /></Link>
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">{c.linhas.map((l) => <li key={l.id} className="rounded-lg bg-muted px-4 py-3"><p className="font-heading font-semibold wrap-anywhere">{l.nome}</p><p className="tabular-nums">{l.destaque}</p></li>)}</ol>
    </section>
  );
}
