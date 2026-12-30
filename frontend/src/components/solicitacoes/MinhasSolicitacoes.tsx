import { CircleCheck, Columns3, FileText, Pause, Play, RotateCw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Acoes } from "@/components/base/Acoes";
import { EstadoVazio } from "@/components/base/EstadoVazio";
import { IconeStand } from "@/components/base/IconesFerramenta";
import { Paginacao } from "@/components/base/Paginacao";
import { TopoEcra } from "@/components/base/TopoEcra";
import { NovaConsulta } from "@/components/consultas/NovaConsulta";
import { BotoesStand } from "@/components/solicitacoes/BotoesStand";
import { FiltrosSolicitacoes } from "@/components/solicitacoes/FiltrosSolicitacoes";
import { JanelaResposta } from "@/components/solicitacoes/JanelaResposta";
import { FaixaCarro } from "@/components/mercado/FaixaCarro";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { EncerrarSolicitacao } from "@/components/solicitacoes/EncerrarSolicitacao";
import { Button } from "@/components/ui/button";
import { limparFiltrosSolicitacoes } from "@/hooks/useFiltrosSolicitacoes";
import { useSolicitacoes } from "@/hooks/useSolicitacoes";
import { estiloPagina } from "@/lib/cores";
import { linkMeuPedido } from "@/lib/solicitacoes";

type Linha = NonNullable<ReturnType<typeof useSolicitacoes>["linhas"]>[number];

/** Um pedido: o veículo, a quantos stands chegou e em que estado está. O que se pode fazer está nos três pontos. */
function CartaoSolicitacao({ linha: s, ocupado }: { linha: Linha; ocupado: boolean }) {
  const cartao = useRef<HTMLLIElement>(null), router = useRouter();
  // Quem vem de uma notificação procura este pedido.
  useEffect(() => { if (s.destacada) cartao.current?.scrollIntoView?.({ block: "nearest" }); }, [s.destacada]);
  const acoes = [
    { nome: "Ver a consulta", icone: <FileText aria-hidden />, fazer: () => router.push(s.consulta) },
    { nome: "Ver no quadro", icone: <Columns3 aria-hidden />, fazer: () => router.push(linkMeuPedido(s.id)) },
    ...(s.mudarPara ? [s.mudarPara === "pausada" ? { nome: "Pausar", icone: <Pause aria-hidden />, fazer: s.mudar } : { nome: "Retomar", icone: <Play aria-hidden />, fazer: s.mudar }] : []),
    ...(s.encerrada ? [] : [{ nome: "Encerrar", icone: <X aria-hidden />, fazer: s.encerrar, perigo: true }]),
  ];
  return (
    <li ref={cartao} className={`grid scroll-my-24 overflow-hidden rounded-xl border bg-card sm:grid-cols-[12rem_minmax(0,1fr)] ${s.destacada ? "ring-2 ring-primary" : ""}`}>
      <FaixaCarro marca={s.marca} />
      <div className="relative flex min-w-0 items-start gap-2 p-4 sm:pr-2 md:pl-5">
        <div className="min-w-0 flex-1 self-center">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0 max-sm:pr-10">
              <h2 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{s.nome}</h2>
              <ul aria-label="O que pediu" className="mt-2 flex flex-wrap gap-2">{s.etiquetas.map((t) => <li key={t} className="rounded-md bg-muted px-2 py-1 text-sm">{t}</li>)}</ul>
            </div>
            <div className="max-xl:w-full xl:text-right"><SeloEstado {...s.estado} /><p className="font-heading font-semibold">{s.stands}</p><p className="text-sm text-muted-foreground">{s.quando}</p></div>
          </div>
          {s.respostas.length > 0 && (
            <ul aria-label="Stands que responderam" className="mt-4 divide-y rounded-lg border">{s.respostas.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-3">
                <div className="min-w-0"><p className="font-semibold wrap-anywhere">{r.stand} <span className="font-normal text-muted-foreground">· {r.concelho}</span></p><p className="flex flex-wrap items-center gap-x-2"><SeloEstado {...r.fase} /><span className="text-sm text-muted-foreground">{r.quando}</span></p></div>
                {r.proposta && <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><p><strong className="font-heading text-xl font-bold tabular-nums">{r.proposta.preco}</strong> <span className="block text-sm text-muted-foreground">{r.proposta.validade}</span></p></div>}
                <BotoesStand resposta={r} solicitacao={s.id} nome={s.nome} operacao={s.operacao} />
              </li>
            ))}</ul>
          )}
          {s.perguntar && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-atencao/60 bg-atencao/10 p-3">
              <p className="font-medium">Já passou algum tempo. Ainda tem interesse?</p>
              <div className="flex flex-wrap gap-2"><Button variant="discreto" className="h-11 px-4 text-base" disabled={ocupado} onClick={s.encerrar}>Encerrar</Button><Button className="h-11 px-4 text-base" disabled={ocupado} onClick={s.manter}>Ainda tenho interesse</Button></div>
            </div>
          )}
        </div>
        {/* No telemóvel fica no canto, para o resto ocupar a largura toda. */}
        <div className="max-sm:absolute max-sm:top-2 max-sm:right-2"><Acoes nome={`a solicitação de ${s.nome}`} acoes={acoes} ocupado={ocupado} /></div>
      </div>
    </li>
  );
}

/** O histórico dos pedidos de um particular aos stands. */
export function MinhasSolicitacoes() {
  const { linhas, aviso, falha, erro, repetir, ocupado, paginacao, filtros, comFiltros, aMudar } = useSolicitacoes(), vazia = !!linhas && !linhas.length && !comFiltros && !aMudar;
  return (
    <section aria-labelledby="solicitacoes" className="flex min-w-0 flex-col gap-5" style={{ ...estiloPagina("mercado"), color: undefined }}>
      <TopoEcra id="solicitacoes" titulo="Solicitações" texto="Os seus pedidos de propostas a stands. Pode pausá-los ou encerrá-los quando quiser.">
        {!vazia && !erro && linhas && <FiltrosSolicitacoes emUso={filtros} encontradas={paginacao.total} aProcurar={aMudar} />}
      </TopoEcra>
      <p role="status" className={aviso ? "flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>
      {falha && <p role="alert" className="text-destructive">{falha}</p>}
      {erro ? <div role="alert" className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 md:p-6"><p>Não foi possível carregar as solicitações. {erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : !linhas ? <div role="status" className="motion-safe:animate-pulse"><span className="sr-only">A carregar as solicitações…</span><span aria-hidden className="block h-40 rounded-xl border bg-card" /></div>
        : vazia ? <EstadoVazio icone={<IconeStand />} titulo="Ainda não pediu propostas" texto="Faça uma consulta de compra ou de venda e, no resultado, escolha “Pedir propostas a stands”."><NovaConsulta /></EstadoVazio>
        : !linhas.length ? <EstadoVazio titulo="Nenhuma solicitação com estes filtros" texto="Mude os filtros ou veja todas as que fez."><Button variant="outline" className="h-11 px-4 text-base max-sm:w-full" onClick={limparFiltrosSolicitacoes}>Ver todas</Button></EstadoVazio>
        : <div aria-busy={aMudar} className={`transition-opacity ${aMudar ? "opacity-60" : ""}`}><ul className="flex flex-col gap-3">{linhas.map((s) => <CartaoSolicitacao key={s.id} linha={s} ocupado={ocupado} />)}</ul><Paginacao {...paginacao} nome="solicitações" inicio="solicitacoes" /></div>}
      <JanelaResposta />
      <EncerrarSolicitacao />
    </section>
  );
}
