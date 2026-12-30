import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Avisos } from "@/components/resultado/Avisos";
import { CarrosSemelhantes } from "@/components/resultado/CarrosSemelhantes";
import { Cartao } from "@/components/base/Cartao";
import { GraficoBarras } from "@/components/graficos/GraficoBarras";
import { GraficoColunas } from "@/components/graficos/GraficoColunas";
import { ListaPrecos } from "@/components/resultado/ListaPrecos";
import { ListaValores } from "@/components/base/ListaValores";
import { ReguaPreco } from "@/components/resultado/ReguaPreco";
import { ResumoFactos } from "@/components/resultado/ResumoFactos";
import { Veredicto } from "@/components/resultado/Veredicto";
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
          {v.pretendido && <p className="max-w-prose">{v.pretendido}</p>}
          {v.nota && <p className="max-w-prose">{v.nota}</p>}
          <p className="max-w-prose text-marinho-texto">{v.comparacao}</p>
          <div className="mt-auto flex flex-wrap gap-3 pt-1">{acoes}</div>
        </div>
        {v.precos.length > 0 && <Cartao titulo="Preços no mercado"><ListaPrecos precos={v.precos} /></Cartao>}
      </div>
      {v.avisos.length > 0 && <div className="flex flex-col gap-2 rounded-xl border border-atencao bg-atencao/10 p-4"><Avisos mensagens={v.avisos} /></div>}
      <ResumoFactos conclusao={v.resumo.conclusao} factos={v.resumo.factos} base={v.resumo.base} />
      <ReguaPreco regua={v.resumo.regua} />
      {v.anuncio && (v.anuncio.linhas.length > 0 || v.anuncio.url) && <Cartao titulo="Este anúncio">{v.anuncio.linhas.length > 0 ? <ListaValores linhas={v.anuncio.linhas} /> : <p className="text-muted-foreground">Ainda não temos o histórico deste anúncio.</p>}{v.anuncio.url && <a href={v.anuncio.url} target="_blank" rel="noopener noreferrer" className="foco mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium text-primary hover:underline">Ver o anúncio<ExternalLink aria-hidden className="size-4" /></a>}</Cartao>}
      <div className="grid gap-6 empty:hidden md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
        {v.contas.length > 0 && <Cartao titulo="As contas"><ListaValores linhas={v.contas} />{v.lucro && <p className="mt-3 border-t pt-4 text-muted-foreground">{v.lucro}</p>}</Cartao>}
        {v.venda.length > 0 && <Cartao titulo="Quanto pode receber"><ListaPrecos precos={v.venda} /></Cartao>}
        {v.graficos.modelos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.modelos} /></div>}
        {v.graficos.precos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.precos} /></div>}
        {v.graficos.anos && <div className="cartao flex flex-col [&>figure]:flex-1">{/* Lado a lado, num telemóvel, só cabem os anos de um carro. */}{v.graficos.anos.barras.length > 7 ? <GraficoBarras {...v.graficos.anos} /> : <GraficoColunas {...v.graficos.anos} />}</div>}
        {v.graficos.km && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.km} /></div>}
      </div>
      {v.carros.length > 0 && (
        <div className="flex flex-col gap-4 pt-4">
          <div>
            <h2 id="semelhantes" className="sobre-estrada w-fit scroll-mt-20 text-2xl font-bold tracking-tight">{v.tituloCarros}</h2>
            <p className="text-muted-foreground">{notaCarros}</p>
          </div>
          <CarrosSemelhantes carros={v.carros} />
        </div>
      )}
    </section>
  );
}
