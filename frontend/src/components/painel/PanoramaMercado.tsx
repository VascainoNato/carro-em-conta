import { Info, RotateCw } from "lucide-react";
import Link from "next/link";
import { Paginacao } from "@/components/base/Paginacao";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { GraficoBarras } from "@/components/graficos/GraficoBarras";
import { GraficoColunas } from "@/components/graficos/GraficoColunas";
import { IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { TabelaVeiculos } from "@/components/resultado/TabelaVeiculos";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePanorama } from "@/hooks/usePanorama";
import { FormularioAtual } from "@/stores/formulario.store";

const osso = "rounded bg-muted";

/** O mercado de um carro de cada vez: quanto custa, como o preço muda com o ano e os quilómetros, e os que estão à venda. */
export function PanoramaMercado() {
  const { loja, pronto, campos, atalhos, atalho, usarAtalho, incompleto, tabela, paginacao, aMudar, vista: v, aAtualizar, recolha, comprar, vender, vazio, erro, repetir } = usePanorama();
  if (vazio) return null;
  return (
    <section aria-labelledby="mercado" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="mercado" className="text-xl font-bold tracking-tight">O mercado hoje</h2>
        {recolha && <p className="text-sm text-muted-foreground">{recolha}</p>}
      </div>
      <div className="rounded-xl border bg-card">
        {pronto && (
          <div className="flex flex-col gap-5 border-b p-5 md:p-6">
            <FormularioAtual value={loja}>
              <fieldset className="min-w-0">
                <legend className="mb-2 font-heading font-semibold">Escolha o veículo e o ano</legend>
                <div className="grid items-start gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]"><ListaCampos campos={campos} /></div>
              </fieldset>
            </FormularioAtual>
            <EscolhaModelo legenda="Ou comece por um destes" opcoes={atalhos} valor={atalho} mudar={usarAtalho} />
          </div>
        )}
        {erro ? (
          <div role="alert" className="flex flex-col items-start gap-4 p-5 md:p-6"><p>Não foi possível carregar os preços de mercado. {erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        ) : incompleto ? (
          <p role="status" className="p-5 text-muted-foreground md:p-6">Escolha o modelo para ver os preços.</p>
        ) : !v ? (
          <div role="status" className="p-5 md:p-6">
            <span className="sr-only">A carregar os preços de mercado…</span>
            <div aria-hidden className="flex flex-col gap-6 motion-safe:animate-pulse"><span className={`h-7 w-48 ${osso}`} /><span className={`h-16 ${osso}`} /><span className={`h-56 ${osso}`} /></div>
          </div>
        ) : (
          <div aria-busy={aAtualizar} className={`flex flex-col gap-7 p-5 transition-opacity md:p-6 ${aAtualizar ? "opacity-50" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <h3 aria-live="polite" className="text-2xl font-bold tracking-tight">{v.nome}</h3>
              <div className="flex flex-wrap gap-2">
                <Link href={comprar} className={buttonVariants({ variant: "outline", className: "h-11 gap-2 px-4 text-base" })}><IconeComprar />Vou comprar um</Link>
                <Link href={vender} className={buttonVariants({ variant: "outline", className: "h-11 gap-2 px-4 text-base" })}><IconeVender />Vou vender um</Link>
              </div>
            </div>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
              {v.dados.map((d) => (
                <div key={d.id} className="flex min-w-0 flex-col">
                  <dt className="text-muted-foreground">{d.rotulo}</dt>
                  <dd className="font-heading text-2xl leading-tight font-bold tracking-tight tabular-nums">{d.valor}</dd>
                  <dd className="text-sm text-muted-foreground">{d.detalhe}</dd>
                </div>
              ))}
            </dl>
            {v.aviso && <p className="flex items-start gap-2"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />{v.aviso}</p>}
            {(v.anos || v.km) && (
              <div className={`grid gap-8 ${v.anos && v.km ? "xl:grid-cols-2 xl:gap-10" : ""}`}>
                {v.anos && <GraficoColunas {...v.anos} />}
                {v.km && <GraficoBarras {...v.km} />}
              </div>
            )}
            {tabela && tabela.linhas.length > 0 && (
              <section aria-labelledby="mercado-carros" className="min-w-0 border-t pt-6">
                <h4 id="mercado-carros" className="mb-1 scroll-mt-20 font-heading text-lg font-semibold">Veículos à venda</h4>
                <TabelaVeiculos tabela={tabela} paginacao={null} aMudar={aMudar} />
              </section>
            )}
          </div>
        )}
      </div>
      {!erro && !incompleto && v && tabela && tabela.linhas.length > 0 && paginacao && <Paginacao {...paginacao} nome="veículos à venda" inicio="mercado-carros" />}
    </section>
  );
}
