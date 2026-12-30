"use client";

import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AbrirConsulta, ConsultaAberta } from "@/components/consultas/ConsultaAberta";
import { ConfirmarIntervalo } from "@/components/formularios/ConfirmarIntervalo";
import { ConsultaRecusada } from "@/components/consultas/ConsultaRecusada";
import { EcraPasso } from "@/components/ecras/EcraPasso";
import { FormularioPasso } from "@/components/formularios/FormularioPasso";
import { JanelaGuardada } from "@/components/formularios/JanelaGuardada";
import { PesquisaRapida } from "@/components/formularios/PesquisaRapida";
import { ResultadoComparacao } from "@/components/resultado/ResultadoComparacao";
import { ResumoPercurso } from "@/components/formularios/ResumoPercurso";
import { Button, buttonVariants } from "@/components/ui/button";
import { useComparacao } from "@/hooks/useComparacao";
import { useInicio } from "@/hooks/useConta";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { etapasComparar } from "@/lib/percurso";
import { Partilhar } from "../partilhar";

const CABECAS = {
  modelos: { titulo: "Que veículos quer comparar?", texto: "Escolha dois ou três modelos e veja o preço de cada um no mercado." },
  resultado: { titulo: NOMES_FERRAMENTA.comparar.resultado, texto: "Preços dos veículos à venda em Portugal." },
};
const RECEBE = ["Qual é o mais barato, e por quanto", "Quanto muda o preço de um ano para o outro", "Os preços de cada ano, lado a lado"];

export function Comparador({ separadores }: { separadores: ReactNode }) {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista, ir, recomecar, resumo, juntar, pesquisa, confirmacao, guardada, ...formulario } = useComparacao();
  const inicio = useInicio();
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={etapasComparar(passo)} passo={passo} ferramenta={{ tipo: "comparar" }} numero={passo === "resultado" ? numero : null} {...CABECAS[passo]} acima={passo === "modelos" && separadores} lado={passo === "resultado" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      {passo === "resultado" && !aAbrir && <ConsultaAberta consulta={consulta} visto={visto} />}
      {aAbrir ? <AbrirConsulta /> : passo === "resultado" && vista ? (
        <ResultadoComparacao vista={vista} acoes={
          <>
            <Button className="h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" onClick={() => ir("modelos")}>Alterar modelos</Button>
            <Button className="h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10" onClick={recomecar}>Nova comparação</Button>
          </>
        } />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
          <FormularioPasso {...formulario} botao="Comparar"
            depois={juntar && <Button type="button" variant="outline" className="h-12 w-full border-dashed text-base text-primary" onClick={juntar}><Plus aria-hidden />Adicionar um 3.º modelo</Button>}
            voltar={<Link href={inicio} className={buttonVariants({ variant: "ghost", className: "h-12 px-4 text-base" })}><ArrowLeft aria-hidden />Voltar</Link>} />
          <div className="flex flex-col gap-6">
            <ResumoPercurso percurso="Comparar veículos" linhas={resumo} recebe={RECEBE} />
            <PesquisaRapida {...pesquisa} />
          </div>
        </div>
      )}
      <ConfirmarIntervalo {...confirmacao} />
      <JanelaGuardada {...guardada} />
    </EcraPasso>
  );
}
