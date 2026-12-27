"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CampoIva } from "@/components/CampoIva";
import { AbrirConsulta, ConsultaAberta } from "@/components/ConsultaAberta";
import { ConsultaRecusada } from "@/components/ConsultaRecusada";
import { EcraPasso } from "@/components/EcraPasso";
import { FormularioPasso } from "@/components/FormularioPasso";
import { ResultadoAvaliacao } from "@/components/ResultadoAvaliacao";
import { ResumoPercurso } from "@/components/ResumoPercurso";
import { Seletor } from "@/components/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAvaliacao } from "@/hooks/useAvaliacao";
import { PAINEL, useInicio } from "@/hooks/useConta";
import { montarEtapas, PERCURSOS } from "@/lib/percurso";
import type { Operacao, Perfil } from "@/types/simulacao.types";
import { Partilhar } from "./partilhar";

interface Props { operacao: Operacao; perfil: Perfil }
const VOLTAR = "h-12 px-4 text-base";

function Percurso({ operacao, perfil }: Props) {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista, ir, recomecar, resumo, percurso, situacao, opcoesSituacao, mudarSituacao, mostrarIva, iva, mudarIva, ...formulario } = useAvaliacao(operacao, perfil);
  const comSessao = useInicio() === PAINEL;
  const textos = PERCURSOS[percurso];
  const cabecas = {
    carro: { titulo: operacao === "vender" ? "Que carro quer vender?" : "Que carro quer comprar?", texto: "Quanto mais pormenores indicar, melhor será a comparação." },
    valores: textos.valores,
    resultado: { titulo: "O seu resultado", texto: textos.nome },
  };
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={montarEtapas(passo, operacao, perfil, comSessao)} passo={passo} numero={passo === "resultado" ? numero : null} {...cabecas[passo]} lado={passo === "resultado" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      {passo === "resultado" && !aAbrir && <ConsultaAberta consulta={consulta} visto={visto} />}
      {aAbrir ? <AbrirConsulta /> : passo === "resultado" && vista ? (
        <ResultadoAvaliacao vista={vista} notaCarros={visto ? "Estavam à venda no dia da consulta. Podem já não estar disponíveis." : undefined} acoes={
          <>
            <Button className="h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" onClick={recomecar}>Avaliar outro carro</Button>
            <Button className="h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10" onClick={() => ir("carro")}>Alterar dados</Button>
          </>
        } />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
          <FormularioPasso key={passo} {...formulario}
            antes={situacao && <Seletor nome="situacao" legenda="Já comprou o carro?" legendaVisivel opcoes={opcoesSituacao} valor={situacao} mudar={mudarSituacao} />}
            depois={mostrarIva && <CampoIva valor={iva} mudar={mudarIva} />}
            botao={passo === "carro" ? "Continuar" : textos.botao} voltar={
            passo === "carro"
              ? <Link href={comSessao ? PAINEL : `/${operacao}`} className={buttonVariants({ variant: "ghost", className: VOLTAR })}><ArrowLeft aria-hidden />Voltar</Link>
              : <Button variant="ghost" className={VOLTAR} onClick={() => ir("carro")}><ArrowLeft aria-hidden />Voltar</Button>
          } />
          <ResumoPercurso percurso={textos.nome} linhas={resumo} recebe={textos.recebe} />
        </div>
      )}
    </EcraPasso>
  );
}

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export function Avaliador(props: Props) {
  return <Suspense><Percurso {...props} /></Suspense>;
}
