import { cn } from "cn";
import { ArrowLeft, FileText, Paperclip, RotateCw, Store, UserCog, Users } from "lucide-react";
import Link from "next/link";
import { Carro } from "@/components/cenas/Carro";
import { BolhaMensagem } from "@/components/chat/BolhaMensagem";
import { EscritaMensagem } from "@/components/chat/EscritaMensagem";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Retrato } from "@/components/chat/Retrato";
import { Button, buttonVariants } from "@/components/ui/button";
import { useConversa } from "@/hooks/useChat";

export function ConversaAberta({ id, mudarGrupo }: { id: string; mudarGrupo: () => void }) {
  const { nome, iniciais, tom, tipo, ligada, detalhe, assunto, pedido, podeMudar, fechada, mensagens, envios, aCarregar, erro, repetir, antigas, voltar, escrita, apagar } = useConversa(id);
  return (
    <>
      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b bg-card px-3 py-1.5 sm:px-4">
        <Button variant="ghost" className="-ml-1 size-11 lg:hidden" onClick={voltar} aria-label="Voltar às conversas"><ArrowLeft aria-hidden className="size-5" /></Button>
        <Retrato ligada={ligada} tom={tom}>{tipo === "geral" ? <Store /> : tipo === "grupo" ? <Users /> : iniciais}</Retrato>
        <div className="min-w-0 flex-1"><h2 className="truncate text-lg leading-tight font-bold">{nome}</h2>{assunto && <p className="truncate text-sm font-medium">{assunto}</p>}<p className="truncate text-sm text-muted-foreground">{detalhe}</p></div>
        {pedido && <Link href={pedido} aria-label="Ver o pedido" title="Ver o pedido" className={cn(buttonVariants({ variant: "ghost", className: "size-11" }))}><FileText aria-hidden className="size-5" /></Link>}
        {podeMudar && <Button variant="ghost" className="size-11" onClick={mudarGrupo} aria-label="Editar grupo" title="Editar grupo"><UserCog aria-hidden className="size-5" /></Button>}
      </header>
      {/* De baixo para cima: abre na última mensagem, e as antigas entram por cima sem mexer no que se está a ler. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain chat-fundo foco px-4 py-4 focus-visible:ring-inset sm:px-8 xl:px-12" tabIndex={0} role="region" aria-label={`Mensagens: ${nome}`}>
        <div className="mb-auto w-full">
          {aCarregar ? <p role="status" className="mx-auto w-fit rounded-lg bg-card px-4 py-2 text-muted-foreground shadow-xs">A carregar a conversa…</p>
            : erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
            : !mensagens.length && !envios.length && <div className="mx-auto my-6 flex max-w-xs flex-col items-center rounded-2xl bg-card px-6 py-5 text-center shadow-xs"><div className="mb-3 w-28"><Carro /></div><p className="font-heading text-lg font-bold">Inicie a conversa</p><p className="text-muted-foreground">Ainda não há mensagens. Escreva a primeira.</p></div>}
          {antigas && <div className="flex justify-center pb-2"><Button variant="outline" className="h-11 rounded-full px-5 text-base" disabled={antigas.aPedir} onClick={antigas.pedir}>{antigas.aPedir ? "A carregar…" : "Ver mensagens mais antigas"}</Button></div>}
          <ul role="log" aria-label="Mensagens" className="flex flex-col">
            {mensagens.map((m) => <BolhaMensagem key={m.id} mensagem={m} apagar={() => apagar.abrir(m.id)} />)}
            {envios.map((e) => (
              <li key={e.chave} className="mt-1.5 max-w-[88%] self-end rounded-xl bg-[#ffefbf]/85 px-2.5 py-1.5 shadow-[0_1px_1.5px_rgb(15_39_71/0.2)] sm:max-w-[70%] xl:max-w-[60%]">
                {e.ficheiro && <p className="flex items-center gap-2 font-medium wrap-anywhere"><Paperclip aria-hidden className="size-4 shrink-0" />{e.ficheiro}</p>}
                {e.texto && <p className="whitespace-pre-wrap wrap-anywhere">{e.texto}</p>}
                {e.erro ? (
                  <div role="alert"><p className="text-destructive">{e.erro}</p><div className="mt-1 flex gap-2"><Button variant="outline" className="h-11 px-3" onClick={e.tentar}><RotateCw aria-hidden />Tentar novamente</Button><Button variant="ghost" className="h-11 px-3" onClick={e.desistir}>Não enviar</Button></div></div>
                ) : <p className="text-right text-xs text-muted-foreground">A enviar…</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {fechada ? <p className="border-t bg-card p-4 text-center text-muted-foreground">{fechada}</p> : <EscritaMensagem key={id} {...escrita} />}
      <Janela aberta={apagar.aberta} fechar={apagar.fechar} titulo="Eliminar a mensagem?" texto="Desaparece para todos, com o ficheiro que tiver.">
        {apagar.erro && <p role="alert" className="mb-4 text-destructive">{apagar.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-12 px-5 text-base" onClick={apagar.fechar}>Cancelar</Button>
          <Button variant="perigo" className="h-12 px-5 text-base" onClick={apagar.confirmar} disabled={apagar.aApagar}>{apagar.aApagar ? "A eliminar…" : "Eliminar para todos"}</Button>
        </BotoesJanela>
      </Janela>
    </>
  );
}
