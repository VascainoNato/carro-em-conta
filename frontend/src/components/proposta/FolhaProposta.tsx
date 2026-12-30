import { cn } from "cn";
import { CalendarCheck, CalendarX } from "lucide-react";
import type { ReactNode } from "react";
import { Cartao } from "@/components/base/Cartao";
import { ListaValores } from "@/components/base/ListaValores";
import { Carro } from "@/components/cenas/Carro";
import { RespostaProposta } from "@/components/proposta/RespostaProposta";
import { VoltarDaProposta } from "@/components/proposta/VoltarDaProposta";
import { ReguaPreco } from "@/components/resultado/ReguaPreco";
import type { VistaProposta } from "@/types/proposta.types";

/** A proposta, para o cliente de uma loja. Não precisa de conta. */
export function FolhaProposta({ p, codigo, pdf }: { p: VistaProposta; codigo: string; pdf: ReactNode }) {
  const Calendario = p.expirada ? CalendarX : CalendarCheck;
  return (
    <div className="relative">
    <VoltarDaProposta />
    <div className="contentor max-w-4xl pt-18 lg:pt-22 xl:pt-10">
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
          <p className={cn("font-heading font-bold tracking-tight text-balance tabular-nums", p.regua ? "text-3xl md:text-4xl" : "text-4xl md:text-5xl")}>{p.preco}</p>
          <p className={cn("mt-4 flex w-fit items-center gap-2 rounded-lg px-3 py-2 font-semibold", p.expirada ? "bg-mau text-white" : "bg-sol text-marinho")}><Calendario aria-hidden className="size-5 shrink-0" />{p.validade}</p>
        </div>
        <div className="w-44 max-sm:hidden md:w-56"><Carro /></div>
      </section>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {p.regua && <div className="min-w-0 md:col-span-2"><ReguaPreco regua={p.regua} titulo="Intervalo proposto" /></div>}
        <div className="min-w-0 md:col-span-2"><RespostaProposta p={p} codigo={codigo} /></div>
        {p.mensagem && <Cartao titulo="Mensagem da loja"><p className="wrap-anywhere whitespace-pre-line">{p.mensagem}</p></Cartao>}
        <div className={`min-w-0 ${p.mensagem ? "" : "md:col-span-2"}`}><Cartao titulo="O veículo"><ListaValores linhas={p.dados} /></Cartao></div>
      </div>
      <p className="sobre-estrada mt-6 text-sm text-muted-foreground">{p.nota}</p>
    </div>
    </div>
  );
}
