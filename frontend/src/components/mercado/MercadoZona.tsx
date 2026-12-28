import { BellPlus, CircleCheck, RotateCw } from "lucide-react";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { Escolha } from "@/components/campos/CampoEscolha";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { Seletor } from "@/components/campos/Seletor";
import { BarraEstrada } from "@/components/graficos/BarraEstrada";
import { AvisosMercado } from "@/components/mercado/AvisosMercado";
import { ChaveAviso } from "@/components/mercado/ChaveAviso";
import { EliminarAviso } from "@/components/mercado/EliminarAviso";
import { FiltrosZona } from "@/components/mercado/FiltrosZona";
import { JanelaAviso } from "@/components/mercado/JanelaAviso";
import { Button } from "@/components/ui/button";
import { useAvisoDoCarro, useZona } from "@/hooks/useZona";
import { estiloPagina } from "@/lib/cores";
import { abrirJanelaZona } from "@/stores/zona.store";
import type { VistaLinhaZona } from "@/types/zona.types";

const CARTAO = "rounded-xl border bg-card p-5 md:p-6";

/** Um modelo: o número que o pôs na lista, em grande e numa estrada, e os outros ao lado. A chave liga o aviso dele, e volta a desligá-lo. */
function LinhaModelo({ linha: l }: { linha: VistaLinhaZona }) {
  const { ligado, mudar } = useAvisoDoCarro(l.carro);
  return (
    <li className="grid items-center gap-x-6 gap-y-3 py-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_auto]">
      <div className="min-w-0 max-lg:min-h-18 max-lg:pr-26">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-heading text-lg font-semibold wrap-anywhere">{l.nome}</span><strong className="font-heading text-lg tabular-nums">{l.destaque}</strong></p>
        <BarraEstrada largura={l.largura} />
      </div>
      <dl className={`grid gap-x-4 gap-y-2 ${l.dados.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>{l.dados.map((d) => <div key={d.rotulo} className="flex min-w-0 flex-col"><dt className="text-sm text-muted-foreground">{d.rotulo}</dt><dd className="font-medium tabular-nums">{d.valor}</dd></div>)}</dl>
      <ChaveAviso carro={l.nome} ligado={ligado} mudar={mudar} className="max-lg:absolute max-lg:top-2 max-lg:right-0" />
    </li>
  );
}

/** O mercado na zona do stand: uma lista de cada vez, e os avisos de quem os criou. */
export function MercadoZona() {
  const z = useZona(), v = z.vista;
  return (
    <section aria-labelledby="mercado-zona" className="flex min-w-0 flex-col gap-5" style={{ ...estiloPagina("mercado"), color: undefined }}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="sobre-estrada"><h1 id="mercado-zona" className="text-3xl font-bold tracking-tight max-sm:text-2xl">Mercado da zona</h1><p className="mt-1 text-muted-foreground">O que se anuncia, quanto custa e quanto tempo fica à venda.</p></div>
        <PlacaAcao largo icone={<BellPlus aria-hidden />} aoCarregar={() => abrirJanelaZona({ tipo: "novo", carro: null })}>Criar aviso</PlacaAcao>
      </div>
      <p role="status" className={z.aviso ? "flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{z.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{z.aviso}</p>
      {z.erro ? <div role="alert" className={`${CARTAO} flex flex-col items-start gap-4`}><p>Não foi possível carregar o mercado. {z.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={z.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : !v || !z.zonas ? <div role="status" className="motion-safe:animate-pulse"><span className="sr-only">A carregar o mercado…</span><span aria-hidden className="block h-96 rounded-xl border bg-card" /></div>
        : (
          <div className="rounded-xl border bg-card">
            <div className="flex flex-col gap-4 border-b p-5 md:p-6">
              <div className="grid items-end gap-4 sm:grid-cols-2 xl:max-w-2xl">
                <Escolha campo={{ id: "zona", rotulo: "Zona", valor: z.zona, opcoes: z.zonas }} mudar={(zona) => z.ver({ zona })} />
                <Seletor nome="janela" legenda="Período" opcoes={z.janelas} valor={z.dias} mudar={(dias) => z.ver({ dias })} />
              </div>
              <EscolhaModelo legenda="O que quer ver" opcoes={z.listas} valor={z.lista} mudar={(lista) => z.ver({ lista })} />
              <FiltrosZona />
            </div>
            <div aria-busy={z.aMudar} className={`p-5 transition-opacity md:p-6 ${z.aMudar ? "opacity-50" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 aria-live="polite" className="text-xl font-bold tracking-tight">{v.nome}: {v.zona}</h2>{z.atualizado && <p className="text-sm text-muted-foreground">{z.atualizado}</p>}</div>
              <p className="mt-1 text-muted-foreground">{v.explica}</p>
              {v.falta ? <p className="mt-5 rounded-lg bg-muted p-4">{v.falta}</p> : <ol className="mt-2 divide-y *:relative">{v.linhas.map((l) => <LinhaModelo key={l.id} linha={l} />)}</ol>}
              <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">Contas feitas com preços pedidos em anúncios. As saídas são anúncios que saíram do mercado, o que não quer dizer que o carro foi vendido.</p>
            </div>
          </div>
        )}
      <AvisosMercado />
      <EliminarAviso />
      <JanelaAviso zonas={z.zonas} />
    </section>
  );
}
