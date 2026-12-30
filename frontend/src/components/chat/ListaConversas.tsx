import { MessageCirclePlus, Search, Store, Users } from "lucide-react";
import { Retrato } from "@/components/chat/Retrato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { VistaConversa } from "@/types/chat.types";

interface Props { linhas: (VistaConversa & { atual: boolean; escreve: string | null })[]; procura: string; procurar: (t: string) => void; abrir: (id: string) => void; ligada: boolean; daLoja: boolean; gereGrupos: boolean; novaConversa: () => void; novoGrupo: () => void; /** Null quando já estão todas. */ mais: { aPedir: boolean; pedir: () => void } | null }

/** A quantos píxeis do fim se pedem as seguintes. */
const PERTO = 240;

export function ListaConversas({ linhas, procura, procurar, abrir, ligada, daLoja, gereGrupos, novaConversa, novoGrupo, mais }: Props) {
  return (
    <>
      <div className="flex min-h-16 shrink-0 items-center gap-1 px-4">
        <h1 className="flex-1 text-2xl font-bold tracking-tight">Chat</h1>
        {gereGrupos && <Button variant="ghost" className="size-11" onClick={novoGrupo} aria-label="Novo grupo" title="Novo grupo"><Users aria-hidden className="size-5" /></Button>}
        {daLoja && <Button variant="ghost" className="size-11" onClick={novaConversa} aria-label="Nova conversa" title="Nova conversa"><MessageCirclePlus aria-hidden className="size-5" /></Button>}
      </div>
      <div className="relative shrink-0 border-b px-4 pb-3">
        <Search aria-hidden className="pointer-events-none absolute top-3 left-7 size-5 text-muted-foreground" />
        <Input type="search" aria-label="Procurar uma conversa" placeholder="Procurar" autoComplete="off" maxLength={60} className="h-11 rounded-full border-transparent bg-muted pl-10 text-base" value={procura} onChange={(e) => procurar(e.target.value)} />
      </div>
      <p role="status" className={ligada ? "sr-only" : "border-b bg-sol/30 px-4 py-2 text-sm"}>{ligada ? "Chat ligado" : "A ligar… As mensagens novas aparecem quando a ligação voltar."}</p>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={({ currentTarget: l }) => { if (mais && !mais.aPedir && l.scrollHeight - l.scrollTop - l.clientHeight < PERTO) mais.pedir(); }}>
        {!linhas.length && <li className="px-4 py-6 text-muted-foreground">{procura.trim() ? `Nenhuma conversa com “${procura.trim()}”.` : daLoja ? "Ainda não há conversas." : "Ainda não está a falar com nenhum stand."}</li>}
        {linhas.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => abrir(c.id)} aria-current={c.atual || undefined} className="foco group flex w-full items-center gap-3 pl-4 text-left transition-colors hover:bg-muted focus-visible:-outline-offset-2 focus-visible:ring-inset aria-[current=true]:bg-secondary">
              <Retrato ligada={c.ligada} tom={c.tom}>{c.tipo === "geral" ? <Store /> : c.tipo === "grupo" ? <Users /> : c.iniciais}</Retrato>
              <span className="min-w-0 flex-1 border-b py-3.5 pr-4 group-aria-[current=true]:border-transparent">
                <span className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate font-semibold">{c.nome}</span><span className={`shrink-0 text-sm tabular-nums ${c.porLer ? "font-semibold text-primary" : "text-muted-foreground"}`}>{c.quando}</span></span>
                {c.assunto && <span className="block truncate text-sm font-medium">{c.assunto}</span>}
                <span className="flex min-h-6 items-center gap-2">
                  <span className={`min-w-0 flex-1 truncate ${c.escreve ? "font-medium text-primary" : c.porLer ? "font-medium" : "text-muted-foreground"}`}>{c.escreve ?? c.resumo}</span>
                  {c.porLer > 0 && <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold text-primary-foreground tabular-nums"><span className="sr-only">Por ler: </span>{c.porLer > 99 ? "99+" : c.porLer}</span>}
                </span>
              </span>
            </button>
          </li>
        ))}
        {mais && <li className="p-3"><Button variant="ghost" className="h-11 w-full text-base text-primary" onClick={mais.pedir} disabled={mais.aPedir}>{mais.aPedir ? "A carregar…" : "Mostrar mais conversas"}</Button></li>}
      </ul>
    </>
  );
}
