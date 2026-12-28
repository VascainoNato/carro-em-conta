import Link from "next/link";
import { MenuConta } from "@/components/menu/MenuConta";
import { MenuMovel } from "@/components/menu/MenuMovel";
import { PesquisaConsultas } from "@/components/menu/PesquisaConsultas";
import { Placa } from "@/components/base/Placa";
import { PlacaDirecao } from "@/components/base/PlacaDirecao";
import { entradaDe, paginasDoSite } from "@/components/menu/paginas";
import { useNavegacao } from "@/hooks/useNavegacao";

/** Com sessão, a pesquisa e o menu da conta ficam no lugar das páginas. No painel, ocupa a largura toda e fica preso, com o menu lateral por baixo. */
export function Cabecalho() {
  const { caminho, comSessao, lateral } = useNavegacao();
  return (
    <header id="cabecalho" className={`border-b bg-card ${lateral ? "z-30 lg:sticky lg:top-0" : ""}`}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:shadow-md">Saltar para o conteúdo</a>
      <div className={`${lateral ? "px-4 sm:px-6 lg:h-[calc(4rem-1px)]" : "contentor"} flex items-center gap-3 md:gap-6 ${comSessao ? "max-md:flex-wrap md:grid md:grid-cols-[1fr_17rem_1fr] lg:grid-cols-[1fr_28rem_1fr] xl:grid-cols-[1fr_32rem_1fr]" : "md:items-stretch"}`}>
        <Link href={comSessao ? "/painel" : "/"} aria-label="TabelAuto" className="foco my-3 mr-auto w-fit rounded-md text-lg max-[22.5rem]:text-[0.95rem]"><Placa /></Link>
        {comSessao ? (
          <>
            {/* Os lados têm a mesma largura, para a pesquisa ficar no meio do ecrã. No telemóvel, tem uma linha só dela. */}
            <div className="max-md:order-last max-md:w-full max-md:pb-3"><PesquisaConsultas /></div>
            <div className="flex items-center gap-3 justify-self-end"><MenuConta />{lateral && <MenuMovel />}</div>
          </>
        ) : (
          <>
            <nav aria-label="Principal" className="hidden md:flex md:gap-1 lg:gap-2">
              {paginasDoSite(caminho).map((p) => (
                <Link key={p.href} href={p.href} aria-current={p.atual ? "page" : undefined}
                  className={`foco flex min-h-11 items-center border-b-3 px-3 font-medium transition-colors ${p.atual ? "border-primary text-primary" : "border-transparent hover:text-primary"}`}>
                  {p.nome}
                </Link>
              ))}
            </nav>
            {/* Nos telemóveis mais estreitos não cabe ao lado do nome: fica só no menu. */}
            <div className="hidden whitespace-nowrap max-sm:text-sm max-sm:[&_svg]:hidden min-[22.5rem]:flex"><PlacaDirecao {...entradaDe(caminho)} /></div>
            <MenuMovel />
          </>
        )}
      </div>
    </header>
  );
}
