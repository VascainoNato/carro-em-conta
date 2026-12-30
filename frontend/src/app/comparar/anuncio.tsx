"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { AbrirConsulta, ConsultaAberta } from "@/components/consultas/ConsultaAberta";
import { ConsultaRecusada } from "@/components/consultas/ConsultaRecusada";
import { EcraPasso } from "@/components/ecras/EcraPasso";
import { AnuncioLido } from "@/components/formularios/AnuncioLido";
import { FormularioPasso } from "@/components/formularios/FormularioPasso";
import { JanelaGuardada } from "@/components/formularios/JanelaGuardada";
import { ResumoPercurso } from "@/components/formularios/ResumoPercurso";
import { PainelProcesso } from "@/components/quadro/PainelProcesso";
import { ResultadoAvaliacao } from "@/components/resultado/ResultadoAvaliacao";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAnuncio } from "@/hooks/useAnuncio";
import { useInicio } from "@/hooks/useConta";
import { NOMES_FERRAMENTA } from "@/lib/ferramentas";
import { etapasAnuncio } from "@/lib/percurso";
import { Partilhar } from "../partilhar";

const CABECAS = {
  link: { titulo: "Que anúncio quer avaliar?", texto: "Cole o link e veja onde o preço fica no mercado." },
  carro: { titulo: "É este o veículo?", texto: "Comparamos com os veículos semelhantes que estão à venda." },
  resultado: { titulo: NOMES_FERRAMENTA.anuncio.resultado, texto: "O preço do anúncio no mercado. O próprio anúncio não conta para o preço de mercado." },
};
const RECEBE = ["Se o preço está abaixo, dentro ou acima do mercado", "Quanto custam os veículos semelhantes", "As mudanças de preço, se já conhecermos o anúncio"];
const VOLTAR = "h-12 px-4 text-base";

export function AvaliarAnuncio({ separadores }: { separadores: ReactNode }) {
  const { passo, aAbrir, consulta, atual, numero, recusa, visto, partilha, vista, ir, recomecar, resumo, leitura, camposLink, pedeTexto, aLer, guardada, ...formulario } = useAnuncio();
  const inicio = useInicio();
  if (recusa) return <ConsultaRecusada {...recusa} />;
  return (
    <EcraPasso etapas={etapasAnuncio(passo)} passo={passo} ferramenta={{ tipo: "anuncio" }} numero={passo === "resultado" ? numero : null} {...CABECAS[passo]} acima={passo === "link" && separadores} lado={passo === "resultado" && partilha && <Partilhar pedido={partilha} consulta={atual} />}>
      {passo === "resultado" && !aAbrir && <><ConsultaAberta consulta={consulta} visto={visto} /><PainelProcesso key={consulta?.id ?? atual} consulta={consulta?.id ?? atual} /></>}
      {aAbrir ? <AbrirConsulta /> : passo === "resultado" && vista ? (
        <ResultadoAvaliacao vista={vista} notaCarros={visto ? "Estavam à venda no dia da consulta. Podem já não estar disponíveis." : undefined} acoes={
          <>
            <Button className="h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" onClick={recomecar}>Avaliar outro anúncio</Button>
            <Button className="h-11 border-white/40 bg-transparent px-5 text-base text-white hover:bg-white/10" onClick={() => ir("carro")}>Alterar dados</Button>
          </>
        } />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
          <FormularioPasso key={passo} {...formulario} botao={passo === "link" ? "Continuar" : "Comparar com o mercado"} espera={aLer ? "A ler…" : undefined}
            antes={passo === "carro" ? leitura && <AnuncioLido leitura={leitura} /> : (
              <>
                {pedeTexto && <p role="status">Ainda não temos este anúncio. Cole o título ou o texto dele para lermos os dados do veículo, ou continue e escreva-os à mão.</p>}
                <ListaCampos campos={camposLink} />
              </>
            )}
            voltar={passo === "link"
              ? <Link href={inicio} className={buttonVariants({ variant: "ghost", className: VOLTAR })}><ArrowLeft aria-hidden />Voltar</Link>
              : <Button variant="ghost" className={VOLTAR} onClick={() => ir("link")}><ArrowLeft aria-hidden />Voltar</Button>} />
          <ResumoPercurso percurso="Avaliar um anúncio" linhas={resumo ?? []} recebe={RECEBE} />
        </div>
      )}
      <JanelaGuardada {...guardada} />
    </EcraPasso>
  );
}
