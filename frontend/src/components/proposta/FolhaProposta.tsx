import { cn } from "cn";
import { CalendarCheck, CalendarX, Mail } from "lucide-react";
import type { ReactNode } from "react";
import { Carro } from "@/components/cenas/Carro";
import { buttonVariants } from "@/components/ui/button";
import type { VistaProposta } from "@/types/proposta.types";

/** A proposta, para o cliente de uma loja. Não precisa de conta. */
export function FolhaProposta({ p, pdf }: { p: VistaProposta; pdf: ReactNode }) {
  const Calendario = p.expirada ? CalendarX : CalendarCheck;
  return (
    <div className="contentor max-w-4xl pt-8 md:pt-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between md:mb-8">
        <div className="sobre-estrada min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{p.titulo}</h1>
          <p className="mt-2 text-lg wrap-anywhere text-muted-foreground">{p.saudacao}, da loja <strong className="font-semibold text-foreground">{p.loja}</strong></p>
        </div>
        <div className="shrink-0">{pdf}</div>
      </div>
      <section aria-label="Preço" className="flex flex-wrap items-end justify-between gap-6 rounded-xl bg-marinho p-5 text-white md:p-8">
        <div className="min-w-0">
          <p className="text-lg wrap-anywhere text-white/75">{p.carro}</p>
          <p className="mt-4">{p.rotuloPreco}</p>
          <p className="font-heading text-4xl font-bold tracking-tight tabular-nums md:text-5xl">{p.preco}</p>
          <p className={cn("mt-4 flex w-fit items-center gap-2 rounded-lg px-3 py-2 font-semibold", p.expirada ? "bg-mau text-white" : "bg-sol text-marinho")}><Calendario aria-hidden className="size-5 shrink-0" />{p.validade}</p>
        </div>
        <div className="w-44 max-sm:hidden md:w-56"><Carro /></div>
      </section>
      <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
        {p.mensagem && <section className="rounded-xl border bg-card p-5 md:col-span-2"><h2 className="text-xl font-bold tracking-tight">Mensagem da loja</h2><p className="mt-2 wrap-anywhere whitespace-pre-line">{p.mensagem}</p></section>}
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-xl font-bold tracking-tight">O carro</h2>
          <dl className="mt-2 divide-y">{p.dados.map((d) => <div key={d.rotulo} className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{d.rotulo}</dt><dd className="text-right font-semibold wrap-anywhere">{d.valor}</dd></div>)}</dl>
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-xl font-bold tracking-tight">Para responder</h2>
          <p className="mt-2 wrap-anywhere"><strong className="font-semibold">{p.vendedor}</strong><span className="block text-muted-foreground">{p.loja}</span><span className="block text-muted-foreground">{p.contacto}</span></p>
          <a href={p.responder} className={cn(buttonVariants(), "mt-4 h-11 w-full gap-2 px-5 text-base")}><Mail aria-hidden className="size-5" />Responder por email</a>
        </section>
      </div>
      <p className="sobre-estrada mt-6 text-sm text-muted-foreground">{p.nota}</p>
    </div>
  );
}
