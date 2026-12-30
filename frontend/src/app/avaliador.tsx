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
import { JanelaGuardada } from "@/components/formularios/JanelaGuardada";
import { GuardarNaGaragem } from "@/components/garagem/GuardarNaGaragem";
import { AvisoCliente } from "@/components/solicitacoes/AvisoCliente";
import { UsarSimulacao } from "@/components/solicitacoes/UsarSimulacao";
import { PedidoFeito, PedirPropostas } from "@/components/solicitacoes/PedirPropostas";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { Interesse } from "@/components/resultado/Interesse";
import { ResultadoAvaliacao } from "@/components/resultado/ResultadoAvaliacao";
import { ResumoPercurso } from "@/components/formularios/ResumoPercurso";
import { Seletor } from "@/components/campos/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAvaliacao } from "@/hooks/useAvaliacao";
import { PAINEL, useInicio } from "@/hooks/useConta";
import { usePropostasDaConsulta } from "@/hooks/useSolicitacoes";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { caminhoRegisto } from "@/lib/registo";
import { COMPRAR_SEM_PRECO, montarEtapas, PERCURSOS } from "@/lib/percurso";
import type { Operacao, Perfil } from "@/types/simulacao.types";
import { Partilhar } from "./partilhar";

interface Props { operacao: Operacao; perfil: Perfil }
const VOLTAR = "h-12 px-4 text-base", VAZADO = "h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10";

function Percurso({ operacao, perfil }: Props) {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista, ir, recomecar, resumo, percurso, situacao, opcoesSituacao, mudarSituacao, comLucro, mudarLucro, semPreco, mostrarIva, iva, mudarIva, confirmacao, guardada, cliente, falhou, ...formulario } = useAvaliacao(operacao, perfil);
  const comSessao = useInicio() === PAINEL, aberta = consulta?.id ?? atual, aMostrar = passo === "resultado" && !aAbrir ? aberta : null;
  // Com o pedido aos stands à vista, é ele a ação principal.
  const comPedido = usePropostasDaConsulta(aMostrar) !== null;
  const textos = { ...PERCURSOS[percurso], ...(semPreco && COMPRAR_SEM_PRECO) };
  const cabecas = {
    carro: { titulo: operacao === "vender" ? "Que veículo quer vender?" : "Que veículo quer comprar?", texto: "Quanto mais pormenores indicar, melhor será a comparação." },
    valores: textos.valores,
    resultado: { titulo: NOMES_FERRAMENTA[operacao].resultado, texto: textos.nome },
  };
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={montarEtapas(passo, operacao, perfil, comSessao)} passo={passo} ferramenta={{ tipo: operacao }} numero={passo === "resultado" ? numero : null} {...cabecas[passo]} lado={passo === "resultado" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      <AvisoCliente cliente={cliente.vista} simulacao={!!cliente.pedido && (!aMostrar || cliente.pedido.atendimento?.consulta !== aMostrar)} erro={passo === "resultado" ? falhou : cliente.erro} />
      {aMostrar && <UsarSimulacao pedido={cliente.pedido} consulta={aMostrar} />}
      {passo === "resultado" && !aAbrir && <><ConsultaAberta consulta={consulta} visto={visto} /><PainelProcesso key={consulta?.id ?? atual} consulta={consulta?.id ?? atual} /></>}
      {aAbrir ? <AbrirConsulta /> : passo === "resultado" && vista ? (
        <ResultadoAvaliacao vista={vista} notaCarros={visto ? "Estavam à venda no dia da consulta. Podem já não estar disponíveis." : undefined} acoes={
          <>
            <PedidoFeito consulta={aberta} />
            <PedirPropostas key={`propostas-${aberta}`} consulta={aberta} entrada={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />
            <Button className={comPedido ? VAZADO : "h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85"} onClick={recomecar}>Avaliar outro veículo</Button>
            <Button className={VAZADO} onClick={() => ir("carro")}>Alterar dados</Button>
          </>
        } />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
          <FormularioPasso key={passo} {...formulario}
            antes={situacao && <Seletor nome="situacao" legenda="Já comprou o veículo?" legendaVisivel opcoes={opcoesSituacao} valor={situacao} mudar={mudarSituacao} /> || comLucro !== null && <CampoLucro valor={comLucro} mudar={mudarLucro} />}
            depois={mostrarIva && <CampoIva valor={iva} mudar={mudarIva} />}
            botao={passo === "carro" ? "Continuar" : textos.botao} voltar={
            passo === "carro"
              ? <Link href={comSessao ? PAINEL : `/${operacao}`} className={buttonVariants({ variant: "ghost", className: VOLTAR })}><ArrowLeft aria-hidden />Voltar</Link>
              : <Button variant="ghost" className={VOLTAR} onClick={() => ir("carro")}><ArrowLeft aria-hidden />Voltar</Button>
          } />
          <ResumoPercurso percurso={textos.nome} linhas={resumo} recebe={textos.recebe} />
        </div>
      )}
      {passo === "resultado" && !aAbrir && vista && <Interesse key={`interesse-${consulta?.id ?? atual}`} consulta={atual} />}
      {passo === "resultado" && !aAbrir && vista && <GuardarNaGaragem key={`garagem-${consulta?.id ?? atual}`} consulta={consulta?.id ?? atual} carro={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />}
      <ConfirmarIntervalo {...confirmacao} />
      <JanelaGuardada {...guardada} registo={caminhoRegisto(perfil)} />
    </EcraPasso>
  );
}

/** O passo vem do endereço, que só se conhece no browser. Até lá não se mostra a barra dos passos, porque pode ser um resultado. */
export function Avaliador(props: Props) {
  return <Suspense><Percurso {...props} /></Suspense>;
}
