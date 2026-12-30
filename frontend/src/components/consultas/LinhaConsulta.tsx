import { ArrowRight, Share2 } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Acoes, type Acao } from "@/components/base/Acoes";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { SeloConsulta } from "@/components/consultas/SeloConsulta";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { Veredicto } from "@/components/resultado/Veredicto";
import { buttonVariants } from "@/components/ui/button";
import { CORES_FERRAMENTA } from "@/lib/cores";
import type { VistaConsulta } from "@/types/consulta.types";

/** Os botões descem um píxel ao carregar. Aqui não pode ser: a área que cobre a linha encolhia a meio do clique. */
const SEM_DESCER = "active:not-aria-[haspopup]:translate-none";
/** As mesmas colunas no cabeçalho e nas linhas, em todas as listas. A última tem largura fixa, para tudo ficar alinhado. */
const COLUNAS = "gap-x-4 px-4 md:grid-cols-[2.75rem_minmax(0,1fr)_9.5rem_8.5rem_5.5rem] md:px-5 xl:grid-cols-[2.75rem_minmax(0,1fr)_12rem_10rem_12.5rem] xl:gap-x-6";
type Consulta = VistaConsulta & { /** Só na lista da loja. */ autor?: string };

/** Uma linha por consulta. Toda a linha abre a consulta; o resto está no menu, para quem a pode gerir. */
function LinhaConsulta({ consulta: c, n, sai, acoes }: { consulta: Consulta; n: number; sai: boolean; acoes?: Acao[] }) {
  return (
    <li className={`consulta group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-3 py-4 transition-colors hover:bg-secondary/60 md:py-3.5 ${COLUNAS}`} data-sai={sai || undefined} style={{ "--n": Math.min(n, 6) } as CSSProperties}>
      <SeloConsulta tipo={c.tipo} className="hidden md:flex" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"><IconeConsulta tipo={c.tipo} cor className="size-5 md:hidden" /><span className="font-semibold" style={{ color: CORES_FERRAMENTA[c.tipo].texto }}>{c.nome}</span>{c.autor && <span className="font-semibold text-foreground">{c.autor}</span>}<span>{c.quando}</span><span className="whitespace-nowrap">{c.numero}</span>{c.partilhada && <span className="flex items-center gap-1"><Share2 aria-hidden className="size-3.5" />Partilhada</span>}{c.estado && <SeloEstado {...c.estado} />}</p>
        <h3 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{c.titulo}</h3>
        <p className="text-muted-foreground">{c.detalhe}</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 max-md:order-last max-md:col-span-2 md:contents">
        <div className="md:order-none">{c.veredicto && <Veredicto {...c.veredicto} compacto />}</div>
        <p className="max-md:order-first md:text-right"><span className="block text-sm text-muted-foreground">{c.rotulo}</span><strong className={`block font-heading leading-tight font-bold tracking-tight tabular-nums ${/\d/.test(c.valor) ? "text-xl" : "text-base"}`}>{c.valor}</strong></p>
      </div>
      <div className="flex items-center justify-end self-start md:self-center">
        <Link href={c.href} aria-label={`Ver o resultado: ${c.titulo}`} className={cn(buttonVariants({ variant: "ghost" }), "h-11 gap-2 px-3 text-base text-primary after:absolute after:inset-0 max-xl:w-11 max-xl:px-0", SEM_DESCER)}><ArrowRight aria-hidden className="size-4 xl:order-last" /><span className="max-xl:hidden">Ver resultado</span></Link>
        {acoes && <div className="relative z-1"><Acoes nome={`${c.titulo}, ${c.numero}`} acoes={acoes} ocupado={sai} /></div>}
      </div>
    </li>
  );
}

/** A lista de consultas, igual em todas as páginas: carro, resposta e preço sempre no mesmo sítio. */
export function LinhasConsulta({ linhas, qual, aMudar, aSair, acoes }: { linhas: Consulta[]; /** Muda com os filtros e a página: as linhas novas entram uma a uma. */ qual?: string; aMudar?: boolean; aSair?: string | null; /** Sem isto, não há menu. */ acoes?: (i: number) => Acao[] }) {
  return (
    <div aria-busy={aMudar} className={`overflow-hidden rounded-xl border bg-card transition-opacity ${aMudar ? "opacity-60" : ""}`}>
      <div aria-hidden className={`hidden border-b bg-muted/60 py-2.5 text-sm font-medium text-muted-foreground md:grid ${COLUNAS}`}><span className="col-span-2">Veículo</span><span>Resposta</span><span className="text-right">Preço</span><span /></div>
      <ul key={qual} className="painel-lista divide-y">{linhas.map((c, i) => <LinhaConsulta key={c.id} consulta={c} n={i} sai={aSair === c.id} acoes={acoes?.(i)} />)}</ul>
    </div>
  );
}
