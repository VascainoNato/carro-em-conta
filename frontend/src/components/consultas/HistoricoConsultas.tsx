import { ArrowRight, Ban, CircleCheck, PenLine, RotateCw, Users } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConsultasCanceladas } from "@/components/consultas/ConsultasCanceladas";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { FiltrosConsultas } from "@/components/consultas/FiltrosConsultas";
import { GerirConsulta } from "@/components/consultas/GerirConsulta";
import { EstadoVazio } from "@/components/base/EstadoVazio";
import { IconeConsultas } from "@/components/base/IconesFerramenta";
import { LinhasConsulta } from "@/components/consultas/LinhaConsulta";
import { NovaConsulta } from "@/components/consultas/NovaConsulta";
import { Seletor } from "@/components/campos/Seletor";
import { TopoEcra } from "@/components/base/TopoEcra";
import { Paginacao } from "@/components/base/Paginacao";
import { Button, buttonVariants } from "@/components/ui/button";
import { montarConsulta, useConsultas, useRecentes } from "@/hooks/useConsultas";
import { useCanceladas, useGerirConsulta } from "@/hooks/useGerirConsulta";
import { formatarNumero } from "@/lib/formatar";
import { usePainelStore, verSeparador } from "@/stores/painel.store";
import type { Consulta, VistaConsulta } from "@/types/consulta.types";

/** As linhas, ou o que se diz enquanto não as há. "vazio" é para quando há consultas, mas nenhuma com os filtros escolhidos. */
function Lista({ consultas, linhas, aCarregar, erro, repetir, vazio, aMudar, qual }: {
  consultas: Consulta[]; linhas: VistaConsulta[]; aCarregar: boolean; erro: string | null; repetir: () => void; vazio?: ReactNode; aMudar?: boolean; /** Muda com os filtros e a página: as linhas novas entram uma a uma. */ qual?: string;
}) {
  const { abrir, ...janela } = useGerirConsulta(), aSair = usePainelStore((s) => s.aSair);
  if (aCarregar) return (
    <div role="status" className="divide-y overflow-hidden rounded-xl border bg-card">
      <span className="sr-only">A carregar as suas consultas…</span>
      {[0, 1, 2].map((i) => <div key={i} aria-hidden className="flex items-center gap-6 p-5 motion-safe:animate-pulse"><span className="size-11 shrink-0 rounded-lg bg-muted" /><span className="flex flex-1 flex-col gap-2"><span className="h-4 w-24 rounded bg-muted" /><span className="h-5 w-3/5 rounded bg-muted" /></span><span className="h-7 w-24 rounded bg-muted" /></div>)}
    </div>
  );
  if (erro) return <div role="alert" className="cartao flex flex-col items-start gap-4"><p>Não foi possível carregar as suas consultas. {erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>;
  return (
    <>
      {!linhas.length ? vazio ?? <SemConsultas /> : (
        <LinhasConsulta linhas={linhas} qual={qual} aMudar={aMudar} aSair={aSair} acoes={(i) => [
          { nome: "Renomear", icone: <PenLine aria-hidden />, fazer: () => abrir("nome", consultas[i]) },
          { nome: "Quem pode ver", icone: <Users aria-hidden />, fazer: () => abrir("acessos", consultas[i]) },
          { nome: "Cancelar consulta", icone: <Ban aria-hidden />, fazer: () => abrir("cancelar", consultas[i]), perigo: true },
        ]} />
      )}
      <GerirConsulta {...janela} titulo={janela.consulta ? montarConsulta(janela.consulta, new Date()).titulo : ""} />
    </>
  );
}

const SEM = { nada: "Ainda não consultou nenhum veículo", ativas: "Não tem consultas ativas" };
const semTitulo = (canceladas: number | null) => (canceladas ? SEM.ativas : SEM.nada);

/** No painel, os botões de comprar e de vender já estão no topo: aqui só se diz para que serve a lista. */
function SemRecentes() {
  const { total } = useCanceladas(false);
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card p-5 md:p-6">
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary max-sm:hidden"><IconeConsultas className="size-7" /></span>
      <div className="min-w-0"><h3 className="text-lg font-semibold tracking-tight">{semTitulo(total)}</h3><p className="text-muted-foreground">Os preços, as comparações e as contas que fizer ficam guardados aqui.</p></div>
    </div>
  );
}

/** Na página das consultas, para quem ainda não tem nenhuma. */
function SemConsultas() {
  const { total } = useCanceladas(false);
  return <EstadoVazio icone={<IconeConsultas />} titulo={semTitulo(total)} texto="Os preços, as comparações e as contas que fizer ficam guardados aqui, os mais recentes primeiro."><NovaConsulta /></EstadoVazio>;
}

function Aviso() {
  const aviso = usePainelStore((s) => s.aviso);
  return <p role="status" className={aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>;
}

/** Quantas se veem no painel. As outras estão na página delas. */
const RECENTES = 5;

/** As mais recentes, no painel, com a ligação para a página com todas. */
export function ConsultasRecentes() {
  const { total, ...lista } = useRecentes(RECENTES);
  return (
    <section aria-labelledby="recentes" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:gap-x-2">
        <h2 id="recentes" className="mr-auto text-xl font-bold tracking-tight max-sm:flex-1">Consultas recentes</h2>
        {total > 0 && <Link href="/painel/consultas" className={cn(buttonVariants({ variant: "ghost" }), "h-11 gap-2 px-3 text-base text-primary")}>Ver todas ({formatarNumero(total)})<ArrowRight aria-hidden className="size-4" /></Link>}
      </div>
      <Aviso />
      <Lista {...lista} vazio={<SemRecentes />} />
    </section>
  );
}

/** Todas as consultas guardadas, com os filtros, as canceladas e uma página de cada vez. */
export function HistoricoConsultas() {
  const { total, estados, estado, verEstado, avancados, filtrarPor, tirarFiltros, paginacao, ...lista } = useConsultas();
  const separador = usePainelStore((s) => s.separador), verCanceladas = separador === "canceladas", canceladas = useCanceladas(verCanceladas);
  return (
    <section aria-labelledby="consultas" className="min-w-0">
      <div className="mb-6">
        <TopoEcra id="consultas" titulo="Consultas" texto={verCanceladas ? "Reative uma para voltar a ver o resultado." : "Abra uma para voltar a ver o resultado."} acoes={(!!canceladas.total || verCanceladas || total > 0) && (
          <>
            {(!!canceladas.total || verCanceladas) && <div className="w-full sm:w-80"><Seletor nome="separador" legenda="Ativas ou canceladas" opcoes={[{ valor: "ativas", rotulo: `Ativas (${formatarNumero(total)})` }, { valor: "canceladas", rotulo: `Canceladas (${formatarNumero(canceladas.total ?? 0)})` }]} valor={separador} mudar={verSeparador} /></div>}
            {(total > 0 || verCanceladas) && <NovaConsulta />}
          </>
        )}>
          {!verCanceladas && estados.length > 0 && <EscolhaModelo legenda="Resposta e partilha" legendaOculta opcoes={estados} valor={estado} mudar={verEstado} />}
          {!verCanceladas && total > 0 && <FiltrosConsultas emUso={avancados} filtrar={filtrarPor} encontradas={paginacao.total} aProcurar={lista.aMudar || lista.aCarregar} />}
        </TopoEcra>
      </div>
      <Aviso />
      {verCanceladas ? <ConsultasCanceladas {...canceladas} /> : (
        <>
          <Lista {...lista} qual={`${estado}-${JSON.stringify(avancados)}-${paginacao.pagina}`} vazio={total > 0 ? <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 md:p-6"><p>Nenhuma consulta corresponde aos filtros.</p><Button variant="outline" className="h-11 px-4 text-base" onClick={tirarFiltros}>Ver todas</Button></div> : undefined} />
          <Paginacao {...paginacao} nome="consultas" inicio="consultas" />
        </>
      )}
    </section>
  );
}
