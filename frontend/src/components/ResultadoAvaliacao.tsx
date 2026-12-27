import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Avisos } from "@/components/Avisos";
import { Cartao } from "@/components/Cartao";
import { GraficoBarras } from "@/components/GraficoBarras";
import { GraficoColunas } from "@/components/GraficoColunas";
import { ListaPrecos } from "@/components/ListaPrecos";
import { ListaValores } from "@/components/ListaValores";
import { Veredicto } from "@/components/Veredicto";
import type { VistaAvaliacao } from "@/types/avaliacao.types";

interface Props { vista: VistaAvaliacao; acoes: ReactNode; notaCarros?: string }

export function ResultadoAvaliacao({ vista: v, acoes, notaCarros = "Anúncios vistos nos últimos 3 dias. Alguns podem já não estar disponíveis." }: Props) {
  return (
    <section aria-label="Resultado" className="flex flex-col gap-6">
      <div className={`grid gap-6 ${v.precos.length ? "lg:grid-cols-[3fr_2fr]" : ""}`}>
        <div className="flex flex-col gap-5 rounded-xl bg-marinho p-6 text-white md:p-8">
          <p className="text-lg text-marinho-texto">{v.carro}</p>
          <div>
            <p className="text-lg">{v.rotulo}</p>
            <p className={`font-heading font-bold tracking-tight text-balance ${v.precos.length ? "text-5xl md:text-6xl" : "text-3xl"}`}>{v.valor}</p>
          </div>
          {v.veredicto && <div className="flex flex-col gap-2"><Veredicto tom={v.veredicto.tom} mensagem={v.veredicto.mensagem} /><p>{v.veredicto.explicacao}</p></div>}
          {v.ganho && <p className="text-lg">{v.ganho.rotulo}: <strong className="font-semibold text-sol">{v.ganho.valor}</strong></p>}
          {v.nota && <p className="max-w-prose">{v.nota}</p>}
          <p className="max-w-prose text-marinho-texto">{v.comparacao}</p>
          <div className="mt-auto flex flex-wrap gap-3 pt-1">{acoes}</div>
        </div>
        {v.precos.length > 0 && <Cartao titulo="Preços no mercado"><ListaPrecos precos={v.precos} /></Cartao>}
      </div>
      {v.avisos.length > 0 && <div className="flex flex-col gap-2 rounded-xl border border-atencao bg-atencao/10 p-4"><Avisos mensagens={v.avisos} /></div>}
      <div className="grid gap-6 empty:hidden md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
        {v.contas.length > 0 && <Cartao titulo="As contas"><ListaValores linhas={v.contas} />{v.lucro && <p className="mt-3 border-t pt-4 text-muted-foreground">{v.lucro}</p>}</Cartao>}
        {v.venda.length > 0 && <Cartao titulo="Quanto pode receber"><ListaPrecos precos={v.venda} /></Cartao>}
        {v.graficos.precos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.precos} /></div>}
        {v.graficos.anos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoColunas {...v.graficos.anos} /></div>}
        {v.graficos.km && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.km} /></div>}
      </div>
      {v.carros.length > 0 && (
        <div className="flex flex-col gap-4 pt-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Os carros mais semelhantes à venda</h2>
            <p className="text-muted-foreground">{notaCarros}</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {v.carros.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 rounded-xl border bg-card p-5">
                <p className="font-heading text-2xl font-semibold">{c.preco}</p>
                <p className="font-medium">{c.descricao}</p>
                <p className="mb-3 text-sm text-muted-foreground">{c.detalhe}</p>
                {c.url
                  ? <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="foco mt-auto flex min-h-11 items-center justify-between gap-2 border-t pt-2 font-medium text-primary hover:underline">Ver no {c.fonte}<ExternalLink aria-hidden className="size-4 shrink-0" /></a>
                  : <p className="mt-auto border-t pt-3 text-muted-foreground">{c.fonte}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
