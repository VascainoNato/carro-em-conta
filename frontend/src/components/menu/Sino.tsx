import { Popover } from "@base-ui/react/popover";
import { ArrowRightLeft, Bell, CalendarClock, CalendarDays, CarFront, Check, ClipboardCheck, FileSpreadsheet, Info, Mail, MessageCircle, Store, Tag, TrendingUpDown, Trash2, UserCheck, UserCog, X } from "lucide-react";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { SinalAviso, PlacaSino } from "@/components/base/SinalAviso";
import { EstradaLivre } from "@/components/cenas/EstradaLivre";
import { Button } from "@/components/ui/button";
import { useNotificacoes } from "@/hooks/useNotificacoes";
import type { Sinal, TipoAviso } from "@/types/notificacao.types";

const ICONES: Partial<Record<Sinal, ReactNode>> = { obrigacao: <ClipboardCheck />, livre: <Check />, perigo: <strong className="font-heading text-2xl leading-none">!</strong>, proibicao: <X /> };
/** Os de informação dizem do que se trata. */
const ICONES_INFORMACAO: Partial<Record<TipoAviso, ReactNode>> = { "convite-aceite": <UserCheck />, funcao: <UserCog />, "mercado-aviso": <CarFront />, "resumo-semanal": <CalendarDays />, "garagem-valor": <Tag />, "garagem-tendencia": <TrendingUpDown />, "garagem-lembrete": <CalendarClock />, "solicitacao-fase": <Store />, "stock-estado": <FileSpreadsheet />, "processo-mudou": <ArrowRightLeft />, mensagem: <MessageCircle /> };

/** As notificações, no cabeçalho: um sino numa placa, que fica amarela quando há avisos por ler. Abrir marca os avisos como lidos, mas os novos continuam assinalados até fechar. */
export function Sino() {
  const { comConta, aberto, mudar, porLer, avisos, aCarregar, erro, repetir, chegou, eliminar, limpar, falhou } = useNotificacoes();
  const caixa = useRef<HTMLDivElement>(null);
  // O botão carregado desaparece: o foco fica na janela, para o teclado continuar aqui.
  const comFoco = (fazer: () => void) => () => { fazer(); caixa.current?.focus(); };
  if (!comConta) return null;
  return (
    <Popover.Root open={aberto} onOpenChange={(abrir) => mudar(abrir)}>
      <Popover.Trigger aria-label={porLer ? `Notificações: ${porLer} por ler` : "Notificações"} title="Notificações" className="foco-menu group relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg">
        <span key={chegou} className={chegou ? "sinal-chegou" : undefined}><PlacaSino aceso={porLer > 0}><Bell /></PlacaSino></span>
        {porLer > 0 && <span aria-hidden className="absolute -top-1 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-marinho px-1 text-xs font-semibold text-white tabular-nums ring-2 ring-card">{porLer > 99 ? "99+" : porLer}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="center" sideOffset={8} collisionPadding={16} className="z-30 outline-none">
          <Popover.Popup ref={caixa} className="flex max-h-[min(32rem,calc(100dvh-6rem))] w-96 max-w-(--available-width) flex-col rounded-xl border bg-popover shadow-lg outline-none transition duration-150 ease-out data-ending-style:-translate-y-1 data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            <div className="flex min-h-14 items-center justify-between gap-3 border-b py-1.5 pr-1.5 pl-4">
              <Popover.Title className="text-lg font-bold tracking-tight">Notificações</Popover.Title>
              {avisos.length > 0 && <Button variant="ghost" className="h-11 gap-2 px-3 text-base text-primary" onClick={comFoco(limpar)}><Trash2 aria-hidden className="size-4.5" />Limpar todas</Button>}
            </div>
            {falhou && <p role="alert" className="border-b px-4 py-3 text-destructive">Não foi possível eliminar. Tente novamente.</p>}
            {aCarregar ? <p role="status" className="p-4 text-muted-foreground">A carregar…</p>
              : erro ? <div role="alert" className="flex flex-col items-start gap-3 p-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
              : !avisos.length ? <div className="p-4"><EstradaLivre /><p className="mt-3 text-center"><strong className="font-semibold">Estrada livre.</strong> <span className="text-muted-foreground">Não tem notificações.</span></p></div> : (
                <ul className="divide-y overflow-y-auto overscroll-contain">
                  {avisos.map((a) => (
                    <li key={a.id} className={`flex items-start transition-colors hover:bg-secondary/60 ${a.porLer ? "bg-secondary/40" : ""}`}>
                      <Link href={a.href} onClick={() => mudar(false)} className="foco flex min-w-0 flex-1 gap-3 py-4 pl-4 -outline-offset-2">
                        <SinalAviso sinal={a.sinal}>{((a.tipo === "pedido-cliente" || a.tipo === "solicitacao-nova" || a.tipo === "solicitacao-pergunta" || a.tipo === "pedido-atribuido") && <Mail />) || ICONES[a.sinal] || ICONES_INFORMACAO[a.tipo] || <Info />}</SinalAviso>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 font-semibold">{a.titulo}{a.porLer && <span className="size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Por ler</span></span>}</span>
                          <span className="block wrap-anywhere">{a.texto}</span>
                          <span className="block text-sm text-muted-foreground">{a.quando}</span>
                        </span>
                      </Link>
                      <button type="button" aria-label={`Eliminar: ${a.titulo}. ${a.texto}`} title="Eliminar" onClick={comFoco(() => eliminar(a.id))} className="foco m-1.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground -outline-offset-2 hover:bg-destructive/10 hover:text-destructive"><Trash2 aria-hidden className="size-4.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
