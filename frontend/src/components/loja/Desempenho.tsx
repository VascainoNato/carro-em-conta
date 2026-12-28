import { RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { IconeLucro, IconePrevisto } from "@/components/base/IconesFerramenta";
import { SinalAviso } from "@/components/base/SinalAviso";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { GraficoEstrada } from "@/components/graficos/GraficoEstrada";
import { GraficoFaixas } from "@/components/graficos/GraficoFaixas";
import { Mostrador } from "@/components/graficos/Mostrador";
import { EscolhaPessoa } from "@/components/loja/EscolhaPessoa";
import { PlacaPessoa } from "@/components/loja/PlacaPessoa";
import { SimboloConsultas, SimboloNegocios } from "@/components/loja/SimbolosDesempenho";
import { ICONES_ACAO } from "@/components/quadro/icones";
import { Button } from "@/components/ui/button";
import { useDesempenho } from "@/hooks/useDesempenho";
import { estiloFerramenta } from "@/lib/cores";
import { SINAIS_ACAO } from "@/lib/processos";
import type { VistaDesempenho } from "@/types/desempenho.types";
import type { Indicador } from "@/types/ecra.types";

const ICONES: Record<string, ReactNode> = {
  consultas: <SimboloConsultas />, feitos: <SimboloNegocios />,
  compras: <IconeConsulta tipo="comprar" cor className="size-9" />, vendas: <IconeConsulta tipo="vender" cor className="size-9" />,
  margem: <IconeLucro className="size-9 text-(--f-texto)" style={estiloFerramenta("calculadora")} />, prevista: <IconePrevisto className="size-9 text-(--f-texto)" style={estiloFerramenta("calculadora")} />,
  pedidas: <SinalAviso sinal={SINAIS_ACAO.pedir.sinal}>{ICONES_ACAO.pedir}</SinalAviso>, aprovadas: <SinalAviso sinal={SINAIS_ACAO.aprovar.sinal}>{ICONES_ACAO.aprovar}</SinalAviso>,
  alteracoes: <SinalAviso sinal={SINAIS_ACAO.devolver.sinal}>{ICONES_ACAO.devolver}</SinalAviso>, recusadas: <SinalAviso sinal={SINAIS_ACAO.recusar.sinal}>{ICONES_ACAO.recusar}</SinalAviso>,
};
/** Os quatro números de cima, cada um com o seu desenho. A taxa e a resposta veem-se num mostrador igual ao dos planos. */
function Resumo({ numeros, mostradores }: { numeros: Indicador[]; mostradores: VistaDesempenho["mostradores"] }) {
  return (
    <section aria-label="Resumo" className="overflow-hidden rounded-xl border bg-card">
      <dl className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
        {numeros.map((n) => (
          <div key={n.id} className="flex min-w-0 flex-col bg-card px-4 py-4 lg:px-6 lg:py-5">
            <dt className="text-muted-foreground max-sm:text-sm"><span aria-hidden className="mb-3 flex h-20 items-center">{n.id === "taxa" || n.id === "resposta" ? <Mostrador {...mostradores[n.id]} className="w-34" /> : ICONES[n.id]}</span>{n.rotulo}</dt>
            <Valor {...n} />
          </div>
        ))}
      </dl>
    </section>
  );
}
const Valor = ({ valor, detalhe }: Indicador) => (
  <>
    <dd className={`pt-1 font-heading leading-tight font-bold tracking-tight tabular-nums ${!/\d/.test(valor) ? "text-lg text-muted-foreground" : valor === "0" ? "text-xl text-muted-foreground sm:text-2xl" : "text-xl sm:text-2xl"}`}>{valor}</dd>
    {detalhe && <dd className="text-sm text-muted-foreground">{detalhe}</dd>}
  </>
);
/** Uma secção com números lado a lado, com o sinal à esquerda. "vazio" é o que se diz quando não há nada a contar. */
function Numeros({ titulo, numeros, vazio }: { titulo: string; numeros: Indicador[]; vazio?: string | false }) {
  return (
    <section aria-label={titulo} className="overflow-hidden rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3 font-heading text-lg font-semibold lg:px-6">{titulo}</h2>
      {vazio ? <p className="px-4 py-4 text-muted-foreground lg:px-6">{vazio}</p> : (
        <dl className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          {numeros.map((n) => (
            <div key={n.id} className="grid min-w-0 grid-cols-[2.75rem_1fr] content-center items-start gap-x-4 bg-card px-4 py-4 lg:px-6 [&>dd]:col-start-2">
              <dt className="contents text-muted-foreground"><span aria-hidden className="row-span-3 flex size-11 items-center justify-center self-center">{ICONES[n.id]}</span>{n.rotulo}</dt>
              <Valor {...n} />
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
/** Um gráfico sozinho na última linha ocupa-a toda. */
const GRAFICO = "xl:last:odd:col-span-2 min-w-0 rounded-xl border bg-card p-4 md:p-6";
const CARTAO = "min-w-0 rounded-xl border bg-card p-4 md:p-6";

/** O que a equipa fez no período. Só números: não compara nem classifica ninguém. */
export function Desempenho() {
  const { vista: v, vazio, aMudar, erro, repetir, pessoa, dias, filtrar } = useDesempenho();
  return (
    <section aria-labelledby="desempenho" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="sobre-estrada"><h1 id="desempenho" className="text-3xl font-bold tracking-tight max-sm:text-2xl">Desempenho</h1><p className="mt-1 text-muted-foreground">As consultas e os negócios da loja.</p></div>
        <EscolhaPessoa pessoa={pessoa} dias={dias} filtrar={filtrar} legenda="Período do desempenho" sempre />
      </div>
      {erro ? <div role="alert" className={`${CARTAO} flex flex-col items-start gap-4`}><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : !v ? <div role="status" className="flex flex-col gap-5 motion-safe:animate-pulse"><span className="sr-only">A carregar o desempenho…</span>{[0, 1, 2].map((i) => <span key={i} aria-hidden className="h-32 rounded-xl border bg-card" />)}</div>
        : vazio ? <p className={CARTAO}>Ainda não há consultas nem negócios neste período.</p>
        : (
          <div aria-busy={aMudar} className={`flex flex-col gap-5 transition-opacity ${aMudar ? "opacity-50" : ""}`}>
            <Resumo numeros={v.gerais} mostradores={v.mostradores} />
            <Numeros titulo="Negócios" numeros={v.negocios} />
            {v.nota && <p className="sobre-estrada text-sm text-muted-foreground">{v.nota}</p>}
            <div className="grid gap-5 xl:grid-cols-2">
              {v.linha && <div className={GRAFICO}><GraficoEstrada titulo="Consultas ao longo do tempo" legenda="As feitas em cada data" linha={v.linha} colunas={["Quando", "Consultas", "Negócios"]} /></div>}
              {v.estados.length > 0 && <div className={GRAFICO}><GraficoFaixas titulo="Onde estão as consultas" legenda="As feitas neste período, no estado de hoje" barras={v.estados} percurso /></div>}
              {v.vendedores.length > 0 && <div className={GRAFICO}><GraficoFaixas titulo="Negócios feitos por pessoa" barras={v.vendedores} /></div>}
              {v.motivos.length > 0 && <div className={GRAFICO}><GraficoFaixas titulo="Porque se perderam negócios" barras={v.motivos} /></div>}
            </div>
            <Numeros titulo="Avaliações do gerente" numeros={v.avaliacoes} vazio={v.semAvaliacoes && "Ninguém pediu uma avaliação neste período."} />
            <section aria-labelledby="por-pessoa" className="rounded-xl border bg-card">
              <h2 id="por-pessoa" className="border-b px-4 py-3 font-heading text-lg font-semibold lg:px-6">Por pessoa</h2>
              <ul className="divide-y">
                {v.pessoas.map((p) => (
                  <li key={p.id} className="grid gap-4 px-4 py-4 lg:grid-cols-[minmax(14rem,1fr)_2fr] lg:items-center lg:px-6">
                    <div className="flex min-w-0 items-center gap-4"><PlacaPessoa texto={p.iniciais} /><div className="min-w-0"><p className="font-semibold wrap-anywhere">{p.nome}</p>{(v.pessoas.length > 1 || pessoa) && <button type="button" onClick={() => filtrar({ pessoa: pessoa ? "" : p.id })} aria-label={pessoa ? "Ver toda a equipa" : `Ver só o desempenho de ${p.nome}`} className="foco min-h-11 cursor-pointer rounded-sm font-medium text-primary hover:underline">{pessoa ? "Ver toda a equipa" : "Ver só esta pessoa"}</button>}</div></div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">{p.dados.map((d) => <div key={d.rotulo}><dt className="text-sm text-muted-foreground">{d.rotulo}</dt><dd className="font-semibold tabular-nums">{d.valor}</dd></div>)}</dl>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
    </section>
  );
}
