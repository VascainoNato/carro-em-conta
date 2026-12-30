"use client";

import { cn } from "cn";
import { MessageCirclePlus } from "lucide-react";
import Link from "next/link";
import { Carro } from "@/components/cenas/Carro";
import { ConversaAberta } from "@/components/chat/ConversaAberta";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { JanelaConversa } from "@/components/chat/JanelaConversa";
import { ListaConversas } from "@/components/chat/ListaConversas";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { Button, buttonVariants } from "@/components/ui/button";
import { useConversas } from "@/hooks/useChat";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";
import { MEUS_PEDIDOS } from "@/lib/solicitacoes";

/** No computador, a lista e a conversa lado a lado. No telemóvel, um ecrã de cada vez. */
function Conversas() {
  const { aberta, aCarregar, erro, repetir, janela, mudarGrupo, ...lista } = useConversas();
  if (aCarregar) return <p role="status" className="contentor pt-8 text-lg text-muted-foreground">A carregar o chat…</p>;
  if (erro) return <div role="alert" className="contentor flex flex-col items-start gap-4 pt-8"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>;
  return (
    <div className="flex min-h-0 flex-1" data-enche>
      <section aria-label="Conversas" className={`flex w-full min-w-0 flex-col bg-card lg:w-80 lg:shrink-0 lg:border-r xl:w-96 ${aberta ? "max-lg:hidden" : ""}`}><ListaConversas {...lista} /></section>
      <section aria-label="Conversa" className={`flex min-w-0 flex-1 flex-col ${aberta ? "" : "max-lg:hidden"}`}>
        {aberta ? <ConversaAberta key={aberta} id={aberta} mudarGrupo={() => mudarGrupo(aberta)} />
          : (
            <div className="chat-fundo flex flex-1 items-center justify-center p-6">
              <div className="flex max-w-sm flex-col items-center rounded-2xl bg-card px-8 py-7 text-center shadow-sm">
                <div className="mb-4 w-40"><Carro /></div>
                <h2 className="text-xl font-bold tracking-tight">{lista.daLoja || lista.linhas.length ? "Escolha uma conversa" : "Ainda sem conversas"}</h2>
                <p className="mt-1 text-muted-foreground">{lista.daLoja ? "Fale com a sua equipa e envie-lhe consultas, fotografias e documentos." : "Aqui fala com os stands que lhe enviaram propostas. Cada conversa começa quando escolher “Falar com o stand”."}</p>
                {lista.daLoja ? <Button className="mt-5 h-11 gap-2 px-5 text-base" onClick={lista.novaConversa}><MessageCirclePlus aria-hidden className="size-5" />Nova conversa</Button> : <Link href={MEUS_PEDIDOS} className={cn(buttonVariants({ className: "mt-5 h-11 px-5 text-base" }))}>Os meus pedidos</Link>}
              </div>
            </div>
          )}
      </section>
      <JanelaConversa {...janela} />
    </div>
  );
}

export function Chat() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o chat…" titulo="Inicie sessão para ver as suas conversas" />;
  if (!pode(conta, "chat:conversar")) return <SemAcesso texto="A sua conta não tem acesso ao chat." />;
  return <Conversas />;
}
