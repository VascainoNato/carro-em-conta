"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CampoIva, CampoLucro } from "@/components/campos/CampoVisto";
import { AbrirConsulta, ConsultaAberta } from "@/components/consultas/ConsultaAberta";
import { ConfirmarIntervalo } from "@/components/formularios/ConfirmarIntervalo";
import { ConsultaRecusada } from "@/components/consultas/ConsultaRecusada";
import { EcraPasso } from "@/components/ecras/EcraPasso";
import { FormularioPasso } from "@/components/formularios/FormularioPasso";
import { GuardarNaGaragem } from "@/components/garagem/GuardarNaGaragem";
import { PartilharStands } from "@/components/stands/PartilharStands";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { ResultadoAvaliacao } from "@/components/resultado/ResultadoAvaliacao";
import { ResumoPercurso } from "@/components/formularios/ResumoPercurso";
import { Seletor } from "@/components/campos/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAvaliacao } from "@/hooks/useAvaliacao";
import { PAINEL, useInicio } from "@/hooks/useConta";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { COMPRAR_SEM_PRECO, montarEtapas, PERCURSOS } from "@/lib/percurso";
import type { Operacao, Perfil } from "@/types/simulacao.types";
import { Partilhar } from "./partilhar";

interface Props { operacao: Operacao; perfil: Perfil }
const VOLTAR = "h-12 px-4 text-base";

function Percurso({ operacao, perfil }: Props) {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista, ir, recomecar, resumo, percurso, situacao, opcoesSituacao, mudarSituacao, comLucro, mudarLucro, semPreco, mostrarIva, iva, mudarIva, confirmacao, ...formulario } = useAvaliacao(operacao, perfil);
  const comSessao = useInicio() === PAINEL;
  const textos = { ...PERCURSOS[percurso], ...(semPreco && COMPRAR_SEM_PRECO) };
  const cabecas = {
    carro: { titulo: operacao === "vender" ? "Que carro quer vender?" : "Que carro quer comprar?", texto: "Quanto mais pormenores indicar, melhor será a comparação." },
    valores: textos.valores,
    resultado: { titulo: NOMES_FERRAMENTA[operacao].resultado, texto: textos.nome },
  };
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={montarEtapas(passo, operacao, perfil, comSessao)} passo={passo} ferramenta={{ tipo: operacao }} numero={passo === "resultado" ? numero : null} {...cabecas[passo]} lado={passo === "resultado" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      {passo === "resultado" && !aAbrir && <><ConsultaAberta consulta={consulta} visto={visto} /><PainelProcesso key={consulta?.id ?? atual} consulta={consulta?.id ?? atual} /></>}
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
            antes={situacao && <Seletor nome="situacao" legenda="Já comprou o carro?" legendaVisivel opcoes={opcoesSituacao} valor={situacao} mudar={mudarSituacao} /> || comLucro !== null && <CampoLucro valor={comLucro} mudar={mudarLucro} />}
            depois={mostrarIva && <CampoIva valor={iva} mudar={mudarIva} />}
            botao={passo === "carro" ? "Continuar" : textos.botao} voltar={
            passo === "carro"
              ? <Link href={comSessao ? PAINEL : `/${operacao}`} className={buttonVariants({ variant: "ghost", className: VOLTAR })}><ArrowLeft aria-hidden />Voltar</Link>
              : <Button variant="ghost" className={VOLTAR} onClick={() => ir("carro")}><ArrowLeft aria-hidden />Voltar</Button>
          } />
          <ResumoPercurso percurso={textos.nome} linhas={resumo} recebe={textos.recebe} />
        </div>
      )}
      {passo === "resultado" && !aAbrir && vista && <GuardarNaGaragem key={`garagem-${consulta?.id ?? atual}`} consulta={consulta?.id ?? atual} carro={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />}
      {passo === "resultado" && !aAbrir && vista && <PartilharStands key={`stands-${consulta?.id ?? atual}`} consulta={consulta?.id ?? atual} entrada={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />}
      <ConfirmarIntervalo {...confirmacao} />
    </EcraPasso>
  );
}

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export function Avaliador(props: Props) {
  return <Suspense><Percurso {...props} /></Suspense>;
}
