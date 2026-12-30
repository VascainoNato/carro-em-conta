import { cn } from "cn";
import { CircleCheck, Clock, FileText, Handshake, History, MessageCircle, ReceiptEuro, RotateCw, ThumbsDown, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { TopoEcra } from "@/components/base/TopoEcra";
import { EscolhaPeriodo } from "@/components/campos/EscolhaPeriodo";
import { BaseCartao } from "@/components/quadro/BaseCartao";
import { COLUNA, LISTA } from "@/components/quadro/estilos";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { NOMES_RESPOSTA } from "@/components/solicitacoes/BotoesStand";
import { EncerrarSolicitacao } from "@/components/solicitacoes/EncerrarSolicitacao";
import { JanelaResposta } from "@/components/solicitacoes/JanelaResposta";
import { Button, buttonVariants } from "@/components/ui/button";
import { enderecoConversa } from "@/hooks/useChat";
import { useDeslizar } from "@/hooks/useDeslizar";
import { useMeusPedidos } from "@/hooks/useSolicitacoes";
import { linkSolicitacao } from "@/lib/solicitacoes";
import { pedirEncerrar, pedirResposta } from "@/stores/solicitacao.store";
import type { Operacao } from "@/types/simulacao.types";
import type { ColunaPedidos, RespostaCliente, VistaCartaoPedido } from "@/types/solicitacao.types";

const ICONES: Record<RespostaCliente, ReactNode> = { falar: <MessageCircle aria-hidden />, recusar: <ThumbsDown aria-hidden />, confirmar: <Handshake aria-hidden />, "ainda-nao": <Clock aria-hidden /> };

/** Um stand e em que fase está. Sem nenhum a tratar do pedido, diz a quantos chegou. O cartão abre o que há de mais recente, e o resto está nos três pontos. */
function CartaoPedido({ cartao: c, destacado }: { cartao: VistaCartaoPedido; destacado: boolean }) {
  const cartao = useRef<HTMLLIElement>(null), router = useRouter(), r = c.resposta, ir = (href: string) => () => router.push(href);
  // Quem vem de uma notificação procura este pedido.
  useEffect(() => { if (destacado) cartao.current?.scrollIntoView?.({ block: "nearest", inline: "center" }); }, [destacado]);
  const acoes = [
    ...(r?.conversa ? [{ nome: "Abrir a conversa", icone: <MessageCircle aria-hidden />, fazer: ir(enderecoConversa(r.conversa)) }] : []),
    ...(r?.proposta ? [{ nome: "Ver a proposta", icone: <ReceiptEuro aria-hidden />, fazer: ir(r.proposta.href) }] : []),
    ...(r?.podeDizer ?? []).map((x) => ({ nome: NOMES_RESPOSTA[x], icone: ICONES[x], fazer: () => pedirResposta({ solicitacao: c.solicitacao, nome: c.nome, operacao: c.operacao, atendimento: r!.id, stand: r!.stand, resposta: x }), perigo: x === "recusar" })),
    { nome: "Ver a consulta", icone: <FileText aria-hidden />, fazer: ir(c.consulta) },
    { nome: "Ver a solicitação", icone: <History aria-hidden />, fazer: ir(linkSolicitacao(c.solicitacao)) },
    ...(c.encerrada ? [] : [{ nome: "Encerrar a solicitação", icone: <X aria-hidden />, fazer: () => pedirEncerrar({ id: c.solicitacao, nome: c.nome }), perigo: true }]),
  ];
  return (
    <BaseCartao ref={cartao} tipo={c.operacao} numero={c.numero} titulo={c.nome} href={r?.conversa ? enderecoConversa(r.conversa) : r?.proposta?.href ?? linkSolicitacao(c.solicitacao)} acoes={acoes} nomeAcoes={`${c.nome}${r ? `, ${r.stand}` : ""}`} rodape={["Nesta coluna", c.quando]} className={`scroll-my-24 ${destacado ? "ring-2 ring-primary" : ""}`}>
      {r?.proposta && <p className="mt-3"><span className="block text-sm text-muted-foreground">Proposta</span><strong className="block font-heading text-xl font-bold tracking-tight tabular-nums">{r.proposta.preco}</strong><span className="text-sm text-muted-foreground">{r.proposta.validade}</span></p>}
      {r ? <p className="mt-3 wrap-anywhere"><strong className="font-semibold">{r.stand}</strong> <span className="text-muted-foreground">· {r.concelho}</span></p> : <p className="mt-3 font-medium">{c.espera}</p>}
      <div className="mt-1 text-sm [&>span]:whitespace-normal"><SeloEstado {...(r && !(c.encerrada && r.fase.nome !== "Negócio feito") ? r.fase : c.estado)} /></div>
      {c.falta && <p className="mt-3 w-fit rounded-md bg-atencao/20 px-2 py-0.5 text-sm font-medium">{c.falta}</p>}
    </BaseCartao>
  );
}

/** Enquanto não há pedidos, a primeira coluna diz como se faz um. Com filtros, deixa tirá-los. */
function PrimeiroPedido({ comFiltros, limpar }: { comFiltros: boolean; limpar: () => void }) {
  if (comFiltros) return <div className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4 shadow-xs"><p>Nenhum pedido com estes filtros.</p><Button variant="outline" className="h-11 px-4 text-base" onClick={limpar}>Limpar filtros</Button></div>;
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <h3 className="leading-snug font-semibold tracking-tight">Ainda não pediu propostas</h3>
      <p className="mt-2 text-sm text-muted-foreground">Abra uma consulta de compra ou de venda e, no resultado, escolha “Pedir propostas a stands”.</p>
      <Link href="/painel/consultas" className={cn(buttonVariants({ variant: "outline", className: "mt-4 h-11 w-full px-4 text-base" }))}>Ver as consultas</Link>
    </div>
  );
}

/** Os pedidos de um particular, stand a stand: de quem ainda não respondeu ao negócio feito. */
export function MeusPedidos() {
  const q = useMeusPedidos(), { aDeslizar, gestos } = useDeslizar(304);
  return (
    <section aria-labelledby="pedidos" className="flex flex-col lg:min-h-0 lg:flex-1">
      <div className="mb-6">
        <TopoEcra id="pedidos" titulo="Os meus pedidos" texto="Em que fase está cada stand. Falar com um stand não é aceitar o preço." acoes={<div className="grid grid-cols-2 gap-3 max-sm:w-full sm:flex sm:flex-wrap sm:items-center">
          <select aria-label="Comprar ou vender" value={q.filtros.operacao} onChange={(e) => q.filtrar({ operacao: e.target.value as Operacao | "" })} className={`${LISTA} min-w-0 sm:w-44`}><option value="">Compra e venda</option><option value="comprar">Só compra</option><option value="vender">Só venda</option></select>
          <EscolhaPeriodo legenda="Período em que fez o pedido" valor={q.filtros.dias} mudar={(dias) => q.filtrar({ dias })} />
        </div>} />
      </div>
      <p role="status" className={q.aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{q.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{q.aviso}</p>
      {q.erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>Não foi possível carregar os seus pedidos. {q.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={q.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : <>
          {q.colunas && <div className="mb-4 flex flex-col gap-1.5 lg:hidden">
            <label htmlFor="pedidos-coluna" className="font-medium">Fase</label>
            <select id="pedidos-coluna" value={q.aVer} onChange={(e) => q.verColuna(e.target.value as ColunaPedidos)} className={`${LISTA} w-full`}>{q.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.cartoes.length})</option>)}</select>
          </div>}
          <div role="group" aria-label="Fases dos pedidos" aria-busy={!q.colunas || q.aMudar} tabIndex={0} {...gestos} className={`foco flex items-stretch gap-4 rounded-xl transition-opacity lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-x-auto lg:px-2 lg:pb-3 ${q.aMudar ? "opacity-50" : ""} ${aDeslizar ? "lg:cursor-grabbing lg:select-none lg:*:pointer-events-none" : "lg:cursor-grab"}`}>
            {!q.colunas && <><span role="status" className="sr-only">A carregar os seus pedidos…</span>{[0, 1, 2, 3].map((i) => <span key={i} aria-hidden className={`h-80 motion-safe:animate-pulse ${COLUNA} ${i ? "max-lg:hidden" : ""}`} />)}</>}
            {q.colunas?.map((c) => (
              <section key={c.id} aria-labelledby={`pedidos-${c.id}`} className={`${COLUNA} ${c.id === q.aVer ? "" : "max-lg:hidden"}`}>
                <h2 id={`pedidos-${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 font-heading font-semibold"><span>{c.nome}</span><span className="rounded-full bg-card px-2.5 py-0.5 font-sans text-sm font-semibold text-muted-foreground tabular-nums">{c.cartoes.length}</span></h2>
                <div className="flex min-h-32 flex-1 flex-col gap-3 px-3 pt-0.5 pb-3 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
                  {c.cartoes.length ? <ul className="flex flex-col gap-3">{c.cartoes.map((x) => <CartaoPedido key={x.id} cartao={x} destacado={x.solicitacao === q.destaque} />)}</ul>
                    : q.vazio && c.id === "espera" ? <PrimeiroPedido comFiltros={q.vazio === "filtros"} limpar={q.limpar} />
                    : <p className="px-1 py-4 text-sm text-muted-foreground">{c.vazia}</p>}
                </div>
              </section>
            ))}
          </div>
        </>}
      <JanelaResposta />
      <EncerrarSolicitacao />
    </section>
  );
}
