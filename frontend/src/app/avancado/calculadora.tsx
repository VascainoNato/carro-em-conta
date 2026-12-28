"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Avisos } from "@/components/resultado/Avisos";
import { Cartao } from "@/components/base/Cartao";
import { AbrirConsulta, ConsultaAberta } from "@/components/consultas/ConsultaAberta";
import { ConfirmarIntervalo } from "@/components/formularios/ConfirmarIntervalo";
import { ConsultaRecusada } from "@/components/consultas/ConsultaRecusada";
import { EcraPasso } from "@/components/ecras/EcraPasso";
import { FormularioPasso } from "@/components/formularios/FormularioPasso";
import { FormularioSimulacao } from "@/components/formularios/FormularioSimulacao";
import { GraficoBarras } from "@/components/graficos/GraficoBarras";
import { GraficoLinha } from "@/components/graficos/GraficoLinha";
import { Indicadores } from "@/components/resultado/Indicadores";
import { GuardarNaGaragem } from "@/components/garagem/GuardarNaGaragem";
import { PartilharStands } from "@/components/stands/PartilharStands";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { ListaPrecos } from "@/components/resultado/ListaPrecos";
import { PesquisaRapida } from "@/components/formularios/PesquisaRapida";
import { Resposta } from "@/components/resultado/Resposta";
import { ReguaPreco } from "@/components/resultado/ReguaPreco";
import { ResumoFactos } from "@/components/resultado/ResumoFactos";
import { ResumoPercurso } from "@/components/formularios/ResumoPercurso";
import { Seletor } from "@/components/campos/Seletor";
import { TabelaVeiculos } from "@/components/resultado/TabelaVeiculos";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCalculadora } from "@/hooks/useCalculadora";
import { useInicio } from "@/hooks/useConta";
import { OPERACOES, PERFIS } from "@/hooks/useSimulador";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { etapasCalculadora } from "@/lib/percurso";
import { mudarSimulador } from "@/stores/simulador.store";
import { Partilhar } from "../partilhar";

const CABECAS = {
  carro: { titulo: "Para que carro quer fazer as contas?", texto: "Quanto mais pormenores indicar, melhor será a comparação." },
  contas: { titulo: NOMES_FERRAMENTA.calculadora.resultado, texto: "Altere os valores como quiser. O resultado atualiza-se sozinho." },
};
const RECEBE = ["O preço de mercado para este carro", "Até quanto pagar, ou por quanto anunciar", "O cálculo detalhado, com IVA"];

export function Calculadora() {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista: v, ir, recomecar, resumo, pesquisa, simulador: s, mercado: m, notaMercado, confirmacao, ...formulario } = useCalculadora();
  const inicio = useInicio();
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={etapasCalculadora(passo)} passo={passo} ferramenta={{ tipo: "calculadora", detalhe: NOMES_FERRAMENTA[s.operacao].nome }} numero={passo === "contas" ? numero : null} {...CABECAS[passo]} lado={passo === "contas" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      {passo === "contas" && !aAbrir && <><ConsultaAberta consulta={consulta} visto={visto} nota="Pode experimentar outros valores, mas aqui não ficam guardados." /><PainelProcesso key={consulta?.id ?? atual} consulta={consulta?.id ?? atual} /></>}
      {aAbrir ? <AbrirConsulta /> : passo === "contas" && v ? (
        <div className="flex flex-col gap-6">
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <section aria-label="Os seus valores" className="cartao flex flex-col gap-6">
              <Seletor nome="perfil" legenda="Calcular como" legendaVisivel opcoes={PERFIS} valor={s.perfil} mudar={(perfil) => mudarSimulador({ perfil })} />
              <Seletor nome="operacao" legenda="O que vai fazer" legendaVisivel opcoes={OPERACOES} valor={s.operacao} mudar={(operacao) => mudarSimulador({ operacao })} />
              <div>
                <h2 className="mb-3 text-lg font-semibold">Os seus valores</h2>
                <FormularioSimulacao loja={s.loja} campos={s.campos} mostrarIva={s.mostrarIva} mostrarLucro={s.mostrarLucro} />
              </div>
            </section>
            <div className="lg:sticky lg:top-20">
              <Resposta carro={v.carro} resposta={s.resposta} mensagem={s.mensagem} acoes={
                <>
                  <Button className="h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" onClick={recomecar}>Outro carro</Button>
                  <Button className="h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10" onClick={() => ir("carro")}>Alterar dados</Button>
                </>
              } />
            </div>
          </div>
          {v.avisos.length > 0 && <div className="flex flex-col gap-2 rounded-xl border border-atencao bg-atencao/10 p-4"><Avisos mensagens={v.avisos} /></div>}
          <ResumoFactos conclusao={v.resumo.conclusao} factos={v.resumo.factos} base={v.resumo.base} />
          <ReguaPreco regua={v.resumo.regua} />
          <div className="grid gap-6 empty:hidden md:grid-cols-2">
            {v.precos.length > 0 && <Cartao titulo="Preços no mercado"><p className="text-muted-foreground">{v.comparacao}</p><ListaPrecos precos={v.precos} /></Cartao>}
            {v.graficos.modelos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.modelos} /></div>}
            {v.graficos.precos && <div className="cartao flex flex-col [&>figure]:flex-1"><GraficoBarras {...v.graficos.precos} /></div>}
          </div>
          {m.indicadores.length > 0 && (
            <Cartao titulo="Como está o mercado">
              <p className="mb-5 text-muted-foreground">{notaMercado}</p>
              <div className="flex flex-col gap-7">
                <Indicadores itens={m.indicadores} />
                {m.evolucao && <GraficoLinha titulo="Evolução do preço" linha={m.evolucao} />}
                {m.tabela && m.tabela.linhas.length > 0 && (
                  <details className="min-w-0 border-t pt-3">
                    <summary className="foco w-fit cursor-pointer rounded-sm py-2 font-medium text-primary hover:underline">Ver os carros à venda</summary>
                    <TabelaVeiculos tabela={m.tabela} paginacao={m.paginacao} aMudar={m.aMudar} />
                  </details>
                )}
              </div>
            </Cartao>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
          <FormularioPasso {...formulario} botao="Calcular"
            voltar={<Link href={inicio} className={buttonVariants({ variant: "ghost", className: "h-12 px-4 text-base" })}><ArrowLeft aria-hidden />Voltar</Link>} />
          <div className="flex flex-col gap-6">
            <ResumoPercurso percurso="Calculadora de lucro" linhas={resumo} recebe={RECEBE} />
            <PesquisaRapida {...pesquisa} />
          </div>
        </div>
      )}
      {passo === "contas" && !aAbrir && v && <GuardarNaGaragem key={`garagem-${consulta?.id ?? atual}`} consulta={consulta?.id ?? atual} carro={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />}
      {passo === "contas" && !aAbrir && v && <PartilharStands key={`stands-${consulta?.id ?? atual}`} consulta={consulta?.id ?? atual} entrada={partilha?.tipo === "avaliacao" ? partilha.entrada : null} />}
      <ConfirmarIntervalo {...confirmacao} />
    </EcraPasso>
  );
}
