import { CalendarDays, Cog, Euro, Fuel, Gauge, List, MapPin, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Acoes } from "@/components/base/Acoes";
import { Paginacao } from "@/components/base/Paginacao";
import { Placa } from "@/components/base/Placa";
import { Carro } from "@/components/cenas/Carro";
import { AnunciosAviso } from "@/components/mercado/AnunciosAviso";
import { Button } from "@/components/ui/button";
import { useAvisosMercado } from "@/hooks/useZona";
import type { EtiquetaAviso } from "@/types/zona.types";

const ICONES: Record<EtiquetaAviso["tipo"], LucideIcon> = { zona: MapPin, ano: CalendarDays, km: Gauge, preco: Euro, combustivel: Fuel, caixa: Cog };
type Aviso = NonNullable<ReturnType<typeof useAvisosMercado>["avisos"]>[number];

/** Um aviso: o carro na estrada com a marca na matrícula, o que se procura e quantos anúncios apareceram. O que se pode fazer está nos três pontos. */
function CartaoAviso({ aviso: a, fechar }: { aviso: Aviso; fechar: () => void }) {
  const cartao = useRef<HTMLLIElement>(null);
  // Quem vem de uma notificação chega ao topo da página, e os avisos estão no fim.
  useEffect(() => { if (a.aberto) cartao.current?.scrollIntoView?.({ block: "nearest" }); }, [a.aberto]);
  const ver = a.aberto ? [{ nome: "Fechar os anúncios", icone: <List aria-hidden />, fazer: fechar }] : a.tem ? [{ nome: "Ver anúncios novos", icone: <List aria-hidden />, fazer: a.abrir }] : [];
  return (
    <li ref={cartao} className="grid scroll-my-24 overflow-hidden rounded-xl border sm:grid-cols-[12rem_minmax(0,1fr)]">
      <div aria-hidden className="relative flex h-18 items-center justify-between overflow-hidden bg-marinho px-4 sm:h-full sm:min-h-28 sm:flex-col sm:px-0 sm:py-3">
        <span className="absolute inset-x-0 bottom-0 h-7 border-t border-white/60 bg-[#1b3558]"><span className="quadro-estrada absolute inset-x-0 bottom-1.5 block h-0.5" /></span>
        <span className="relative text-sm"><Placa texto={a.marca} /></span>
        <span className="relative block w-24 max-sm:mb-2.5 max-sm:self-end sm:w-28"><Carro /></span>
      </div>
      <div className="flex min-w-0 items-start gap-2 p-4 pr-2 md:pl-5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-3 self-center">
          <div className="min-w-0">
            <h3 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{a.nome}</h3>
            <ul aria-label="O que procura" className="mt-2 flex flex-wrap gap-2">
              {a.etiquetas.map(({ tipo, texto }) => { const Icone = ICONES[tipo]; return <li key={tipo} className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-sm"><Icone aria-hidden className="size-4 shrink-0 text-muted-foreground" />{texto}</li>; })}
            </ul>
          </div>
          <p className="max-xl:w-full xl:text-right"><strong className={`block font-heading ${a.tem ? "text-lg font-bold text-primary" : "font-semibold"}`}>{a.novos}</strong><span className="text-sm text-muted-foreground">nos últimos 7 dias</span></p>
        </div>
        <div className="sm:self-center"><Acoes nome={`o aviso de ${a.nome}, ${a.zona}`} acoes={[...ver, { nome: "Eliminar aviso", icone: <Trash2 aria-hidden />, fazer: a.eliminar, perigo: true }]} /></div>
      </div>
      {a.aberto && <AnunciosAviso id={a.id} nome={a.nome} />}
    </li>
  );
}

/** Os avisos desta pessoa. */
export function AvisosMercado() {
  const { avisos, paginacao, perdido, erro, repetir, fechar } = useAvisosMercado();
  return (
    <section aria-labelledby="avisos-mercado" className="rounded-xl border bg-card p-5 md:p-6">
      <h2 id="avisos-mercado" className="scroll-mt-24 text-xl font-bold tracking-tight">Os seus avisos</h2>
      <p className="mt-1 text-muted-foreground">Recebe uma notificação quando aparecem anúncios novos, no máximo uma por dia para cada aviso.</p>
      {perdido && <p role="status" className="mt-4 rounded-lg border border-atencao/60 bg-atencao/10 p-4">O aviso que abriu já não existe.</p>}
      {erro ? <div role="alert" className="mt-4 flex flex-col items-start gap-3"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
        : !avisos ? <p role="status" className="mt-4 text-muted-foreground">A carregar…</p>
        : !avisos.length ? <p className="mt-4 rounded-lg bg-muted p-4">Ainda não tem avisos. Crie um para um modelo que procura.</p>
        : <><ul className="mt-4 flex flex-col gap-3">{avisos.map((a) => <CartaoAviso key={a.id} aviso={a} fechar={fechar} />)}</ul><Paginacao {...paginacao} nome="avisos" inicio="avisos-mercado" /></>}
    </section>
  );
}
