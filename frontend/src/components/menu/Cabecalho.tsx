import Link from "next/link";
import { MenuConta } from "@/components/menu/MenuConta";
import { MenuMovel } from "@/components/menu/MenuMovel";
import { PesquisaConsultas } from "@/components/menu/PesquisaConsultas";
import { Placa } from "@/components/base/Placa";
import { Sino } from "@/components/menu/Sino";
import { PlacaDirecao } from "@/components/base/PlacaDirecao";
import { entradaDe, paginasDoSite } from "@/components/menu/paginas";
import { useNavegacao } from "@/hooks/useNavegacao";

/** Com sessão, a pesquisa e o menu da conta ficam no lugar das páginas. É o mesmo em todas as páginas de quem tem sessão: a largura toda, a mesma altura e preso no topo. */
export function Cabecalho() {
  const { caminho, comSessao } = useNavegacao();
  return (
    <header id="cabecalho" className={`border-b bg-card ${comSessao ? "z-30 lg:sticky lg:top-0" : ""}`}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:shadow-md">Saltar para o conteúdo</a>
      <div className={`${comSessao ? "px-4 sm:px-6 lg:h-[calc(4rem-1px)]" : "contentor"} flex items-center gap-3 md:gap-6 ${comSessao ? "max-md:flex-wrap md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_28rem_1fr] xl:grid-cols-[1fr_32rem_1fr]" : "md:items-stretch"}`}>
        <Link href={comSessao ? "/painel" : "/"} aria-label="TabelAuto" className={`foco-menu my-3 w-fit rounded-md text-lg max-[22.5rem]:text-[0.95rem] ${comSessao ? "" : "mr-auto"}`}><Placa /></Link>
        {comSessao ? (
          <>
            {/* No computador, os lados têm a mesma largura, para a pesquisa ficar no meio do ecrã. No telemóvel, tem uma linha só dela. */}
            <div className="max-md:order-last max-md:w-full max-md:pb-3"><PesquisaConsultas /></div>
            {/* O sino fica a meio do espaço livre: o recuo desconta o intervalo de um lado, porque do outro não há. */}
            <div className="-ml-3 flex flex-1 items-center md:-ml-6"><div className="mx-auto md:max-lg:px-4"><Sino /></div><MenuConta /><div className="ml-2 sm:ml-3 lg:hidden"><MenuMovel /></div></div>
          </>
        ) : (
          <>
            <nav aria-label="Principal" className="hidden md:flex md:gap-1 lg:gap-2">
              {paginasDoSite(caminho).map((p) => (
                <Link key={p.href} href={p.href} aria-current={p.atual ? "page" : undefined}
                  className={`foco-menu flex min-h-11 items-center border-b-3 px-3 font-medium transition-colors ${p.atual ? "border-primary text-primary" : "border-transparent hover:text-primary"}`}>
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
