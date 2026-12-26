import type { ReactNode } from "react";
import { Avisos } from "@/components/Avisos";
import { Carro } from "@/components/Carro";
import { Cartao } from "@/components/Cartao";
import { GraficoBarras } from "@/components/GraficoBarras";
import { TabelaComparacao } from "@/components/TabelaComparacao";
import type { VistaComparacao } from "@/types/ecra.types";

/** O primeiro é o amarelo do site. Os outros são os do stand. */
const CORES = ["text-sol", "text-[#3f7be8]", "text-[#e3e9f2]"];

export function ResultadoComparacao({ vista: v, acoes }: { vista: VistaComparacao; acoes: ReactNode }) {
  const colunas = v.colunas.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2";
  return (
    <section aria-label="Comparação" className="flex flex-col gap-6">
      <div className="flex flex-col gap-7 rounded-xl bg-marinho p-6 text-white md:p-8">
        {v.frase && <p className="max-w-prose text-xl font-medium text-balance">{v.frase}</p>}
        <ul className={`grid gap-8 md:gap-6 ${colunas}`}>
          {v.colunas.map((c, i) => (
            <li key={c.id} className="flex min-w-0 flex-col">
              <span className="border-b-2 border-marinho-texto"><span className="block w-32 md:w-40"><Carro className={CORES[i]} /></span></span>
              <h2 className="mt-4 text-xl font-semibold">{c.nome}</h2>
              <p className="text-marinho-texto">{c.detalhe}</p>
              <p className="mt-3 font-heading text-4xl font-bold tracking-tight text-balance lg:text-5xl">{c.preco}</p>
              <p className="mt-1 text-marinho-texto">{c.anuncios}</p>
              {c.selos.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{c.selos.map((s) => <li key={s} className="rounded-md bg-sol px-2.5 py-1 font-semibold text-marinho">{s}</li>)}</ul>}
            </li>
          ))}
        </ul>
        <p className="max-w-prose text-marinho-texto">É o preço do meio dos anúncios: metade custa menos, metade custa mais.</p>
        <div className="flex flex-wrap gap-3">{acoes}</div>
      </div>
      {v.avisos.length > 0 && <div className="flex flex-col gap-2 rounded-xl border border-atencao bg-atencao/10 p-4"><Avisos mensagens={v.avisos} /></div>}
      {v.linhas.length > 0 && <Cartao titulo="Lado a lado"><TabelaComparacao vista={v} /></Cartao>}
      {v.graficos.length > 0 && (
        <Cartao titulo="Preço por ano">
          <p className="mb-5 text-muted-foreground">Os mesmos anos e a mesma escala em todos, para comparar as barras.</p>
          <div className={`grid items-start gap-8 ${colunas}`}>{v.graficos.map((g) => <GraficoBarras key={g.id} titulo={g.titulo} barras={g.barras} />)}</div>
        </Cartao>
      )}
    </section>
  );
}
