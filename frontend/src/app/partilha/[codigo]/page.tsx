import { cn } from "cn";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultadoAvaliacao } from "@/components/resultado/ResultadoAvaliacao";
import { ResultadoComparacao } from "@/components/resultado/ResultadoComparacao";
import { EtiquetaConsulta } from "@/components/consultas/SeloConsulta";
import { NumeroConsulta } from "@/components/consultas/NumeroConsulta";
import { LigacaoInicio } from "@/components/menu/LigacaoInicio";
import { buttonVariants } from "@/components/ui/button";
import { formatarData } from "@/lib/formatar";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { montarPartilha } from "@/lib/vistaPartilha";
import { lerPartilha } from "@/servidor/relatorio";
import { PdfPartilhado } from "../../partilhar";
import { Inexistente } from "./inexistente";

interface Props { params: Promise<{ codigo: string }> }

/** Fora dos motores de busca, e sem valores na pré-visualização que o WhatsApp mostra. */
export const metadata: Metadata = {
  title: "Resultado partilhado | TabelAuto", description: "Preços de veículos usados à venda em Portugal.",
  robots: { index: false, follow: false }, referrer: "no-referrer",
};

async function Resultado({ params }: Props) {
  const p = await lerPartilha((await params).codigo);
  if (!p) return <Inexistente />;
  const v = montarPartilha(p.pedido, p.resultado);
  const acoes = <LigacaoInicio className={cn(buttonVariants(), "h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85")}>Fazer a minha consulta</LigacaoInicio>;
  return (
    <div className="contentor pt-8 md:pt-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between md:mb-8">
        <div className="min-w-0">
          <EtiquetaConsulta tipo={v.tema} className="mb-3" />
          <h1 className="sobre-estrada w-fit text-3xl font-bold tracking-tight text-balance md:text-4xl">{NOMES_FERRAMENTA[v.tema].resultado}</h1>
          <p className="mt-2 text-lg font-medium">{v.titulo}</p>
          <p className="mt-1 text-lg text-muted-foreground">{p.autor ? <>Partilhado por <strong className="font-semibold text-foreground">{p.autor}</strong> a </> : "Partilhado a "}{formatarData(p.criadaEm.slice(0, 10))}. {p.precosDe ? <>Os preços são de {formatarData(p.precosDe.slice(0, 10))}.</> : "Os preços são desse dia."}</p>
          {p.numero && <NumeroConsulta numero={p.numero} />}
        </div>
        <div className="shrink-0"><PdfPartilhado codigo={p.codigo} /></div>
      </div>
      {v.tipo === "comparacao" ? <ResultadoComparacao vista={v.vista} acoes={acoes} /> : <ResultadoAvaliacao vista={v.vista} acoes={acoes} notaCarros="Estavam à venda no dia em que o resultado foi partilhado. Podem já não estar disponíveis." />}
    </div>
  );
}

export default function PaginaPartilha({ params }: Props) {
  return <Suspense fallback={<p role="status" className="contentor pt-10 text-lg text-muted-foreground">A carregar o resultado…</p>}><Resultado params={params} /></Suspense>;
}
