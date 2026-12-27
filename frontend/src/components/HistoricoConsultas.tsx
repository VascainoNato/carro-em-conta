import { ArrowRight, Ban, CircleCheck, History, PenLine, RotateCw, Share2, Users } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Acoes, type Acao } from "@/components/Acoes";
import { ConsultasCanceladas } from "@/components/ConsultasCanceladas";
import { EscolhaModelo } from "@/components/EscolhaModelo";
import { GerirConsulta } from "@/components/GerirConsulta";
import { IconeConsulta } from "@/components/IconeConsulta";
import { Seletor } from "@/components/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { Veredicto } from "@/components/Veredicto";
import { useConsultas } from "@/hooks/useConsultas";
import { useCanceladas, useGerirConsulta } from "@/hooks/useGerirConsulta";
import { useSugestoes } from "@/hooks/usePanorama";
import { OPERACOES } from "@/hooks/useSimulador";
import { escolherOperacao, usePainelStore, verSeparador } from "@/stores/painel.store";
import type { JanelaConsulta, VistaConsulta } from "@/types/consulta.types";

const CONVITES = { comprar: "Veja se é bom preço, por exemplo, num destes:", vender: "Veja por quanto pode anunciar, por exemplo, um destes:" };

/** Os botões descem um píxel ao carregar. Aqui não pode ser: a área que cobre a linha encolhia a meio do clique. */
const SEM_DESCER = "active:not-aria-[haspopup]:translate-none";

/** As mesmas colunas no cabeçalho e nas linhas. A última tem largura fixa, para tudo ficar alinhado. */
const COLUNAS = "gap-x-4 px-4 md:grid-cols-[2.75rem_minmax(0,1fr)_9.5rem_8.5rem_5.5rem] md:px-5 xl:grid-cols-[2.75rem_minmax(0,1fr)_12rem_10rem_12.5rem] xl:gap-x-6";

/** Uma linha por consulta. Toda a linha abre a consulta; o resto está no menu. */
function Linha({ consulta: c, n, sai, gerir }: { consulta: VistaConsulta; n: number; sai: boolean; gerir: (janela: JanelaConsulta) => void }) {
  const acoes: Acao[] = [
    { nome: "Renomear", icone: <PenLine aria-hidden />, fazer: () => gerir("nome") },
    { nome: "Quem pode ver", icone: <Users aria-hidden />, fazer: () => gerir("acessos") },
    { nome: "Cancelar consulta", icone: <Ban aria-hidden />, fazer: () => gerir("cancelar"), perigo: true },
  ];
  return (
    <li className={`consulta group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-3 py-4 transition-colors hover:bg-secondary/60 md:py-3.5 ${COLUNAS}`} data-sai={sai || undefined} style={{ "--n": Math.min(n, 6) } as CSSProperties}>
      <span aria-hidden className="hidden size-11 items-center justify-center rounded-lg bg-secondary text-primary group-hover:bg-card md:flex"><IconeConsulta tipo={c.tipo} className="size-5" /></span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"><IconeConsulta tipo={c.tipo} className="size-4 text-primary md:hidden" /><span className="font-semibold text-primary">{c.nome}</span><span>{c.quando}</span><span className="whitespace-nowrap">{c.numero}</span>{c.partilhada && <span className="flex items-center gap-1"><Share2 aria-hidden className="size-3.5" />Partilhada</span>}</p>
        <h3 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{c.titulo}</h3>
        <p className="text-muted-foreground">{c.detalhe}</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 max-md:order-last max-md:col-span-2 md:contents">
        <div className="md:order-none">{c.veredicto && <Veredicto {...c.veredicto} compacto />}</div>
        <p className="max-md:order-first md:text-right"><span className="block text-sm text-muted-foreground">{c.rotulo}</span><strong className={`block font-heading leading-tight font-bold tracking-tight tabular-nums ${/\d/.test(c.valor) ? "text-xl" : "text-base"}`}>{c.valor}</strong></p>
      </div>
      <div className="flex items-center justify-end self-start md:self-center">
        <Link href={c.href} aria-label={`Ver o resultado: ${c.titulo}`} className={cn(buttonVariants({ variant: "ghost" }), "h-11 gap-2 px-3 text-base text-primary after:absolute after:inset-0 max-xl:w-11 max-xl:px-0", SEM_DESCER)}><ArrowRight aria-hidden className="size-4 xl:order-last" /><span className="max-xl:hidden">Ver resultado</span></Link>
        <div className="relative z-1"><Acoes nome={`${c.titulo}, ${c.numero}`} acoes={acoes} ocupado={sai} /></div>
      </div>
    </li>
  );
}

/** Quantas se veem no painel. As outras estão na página delas. */
const RECENTES = 5;

/** As consultas guardadas. No painel, "resumido" mostra só as mais recentes e a ligação para a página com todas. */
export function HistoricoConsultas({ resumido }: { resumido?: boolean }) {
  const { linhas, total, porVer, verTodas, aCarregar, erro, repetir, aSair, aviso, filtros, filtro, filtrar, estados, estado, verEstado, tirarFiltros } = useConsultas(resumido ? RECENTES : undefined);
  const { sugestoes, operacao } = useSugestoes();
  const { abrir, ...janela } = useGerirConsulta(), canceladas = useCanceladas();
  const separador = usePainelStore((s) => s.separador), verCanceladas = !resumido && separador === "canceladas";
  return (
    <section aria-labelledby="consultas" className="min-w-0">
      <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:gap-x-2 ${resumido ? "mb-4" : "mb-6"}`}>
        <div className="mr-auto max-sm:flex-1">
          {resumido ? <h2 id="consultas" className="text-xl font-bold tracking-tight">Consultas recentes</h2> : (
            <>
              <h1 id="consultas" className="text-3xl font-bold tracking-tight max-sm:text-2xl">Consultas</h1>
              <p className="mt-1 text-muted-foreground">{verCanceladas ? "Reative uma para voltar a ver o resultado." : "Abra uma para voltar a ver o resultado."}</p>
            </>
          )}
        </div>
        {resumido && total > 0 && <Link href="/painel/consultas" className={cn(buttonVariants({ variant: "ghost" }), "h-11 gap-2 px-3 text-base text-primary")}>Ver todas ({total})<ArrowRight aria-hidden className="size-4" /></Link>}
        {!resumido && (!!canceladas.total || verCanceladas) && <div className="w-full sm:max-w-sm"><Seletor nome="separador" legenda="Ativas ou canceladas" opcoes={[{ valor: "ativas", rotulo: `Ativas (${total})` }, { valor: "canceladas", rotulo: `Canceladas (${canceladas.total ?? 0})` }]} valor={separador} mudar={verSeparador} /></div>}
        {!resumido && !verCanceladas && filtros.length > 0 && <div className="w-full"><EscolhaModelo legenda="Tipo de consulta" opcoes={filtros} valor={filtro} mudar={filtrar} /></div>}
        {!resumido && !verCanceladas && estados.length > 0 && <div className="w-full"><EscolhaModelo legenda="Resposta e partilha" opcoes={estados} valor={estado} mudar={verEstado} /></div>}
      </div>
      <p role="status" className={aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>

      {verCanceladas ? <ConsultasCanceladas {...canceladas} /> : aCarregar ? (
        <div role="status" className="divide-y overflow-hidden rounded-xl border bg-card">
          <span className="sr-only">A carregar as suas consultas…</span>
          {[0, 1, 2].map((i) => <div key={i} aria-hidden className="flex items-center gap-6 p-5 motion-safe:animate-pulse"><span className="size-11 shrink-0 rounded-lg bg-muted" /><span className="flex flex-1 flex-col gap-2"><span className="h-4 w-24 rounded bg-muted" /><span className="h-5 w-3/5 rounded bg-muted" /></span><span className="h-7 w-24 rounded bg-muted" /></div>)}
        </div>
      ) : erro ? (
        <div role="alert" className="cartao flex flex-col items-start gap-4"><p>Não foi possível carregar as suas consultas. {erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
      ) : linhas.length === 0 && total > 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 md:p-6"><p>Nenhuma consulta corresponde aos filtros.</p><Button variant="outline" className="h-11 px-4 text-base" onClick={tirarFiltros}>Ver todas</Button></div>
      ) : linhas.length === 0 ? (
        <div className="flex items-start gap-4 rounded-xl border bg-card p-5 md:p-6">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary max-sm:hidden"><History className="size-6" /></span>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold tracking-tight">{canceladas.total ? "Não tem consultas ativas" : "Ainda não consultou nenhum carro"}</h3>
            <p className="text-muted-foreground">Os preços, as comparações e as contas que fizer ficam guardados aqui.</p>
            {sugestoes.length > 0 && (
              <>
                <div className="mt-4 max-w-xs"><Seletor nome="sugestoes" legenda="O que vai fazer" opcoes={OPERACOES} valor={operacao} mudar={escolherOperacao} /></div>
                <p aria-live="polite" className="mt-3 mb-2 font-medium">{CONVITES[operacao]}</p>
                <ul className="flex flex-wrap gap-2">
                  {sugestoes.map((s) => <li key={s.id}><Link href={s.href} className={cn(buttonVariants({ variant: "outline" }), "h-11 gap-2 px-4 text-base")}>{s.nome}<ArrowRight aria-hidden className="size-4 text-primary" /></Link></li>)}
                </ul>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border bg-card">
            <div aria-hidden className={`hidden border-b bg-muted/60 py-2.5 text-sm font-medium text-muted-foreground md:grid ${COLUNAS}`}><span className="col-span-2">Carro</span><span>Resposta</span><span className="text-right">Preço</span><span /></div>
            <ul key={`${filtro}-${estado}`} className="painel-lista divide-y">{linhas.map((c, i) => <Linha key={c.id} consulta={c} n={i} sai={aSair === c.id} gerir={(j) => abrir(j, c.id)} />)}</ul>
          </div>
          {!resumido && porVer > 0 && <Button variant="outline" className="mt-4 h-12 w-full text-base" onClick={verTodas}><History aria-hidden />{porVer === 1 ? "Ver mais 1" : `Ver mais ${porVer}`}</Button>}
        </>
      )}

      <GerirConsulta {...janela} titulo={linhas.find((l) => l.id === janela.consulta?.id)?.titulo ?? ""} />
    </section>
  );
}
