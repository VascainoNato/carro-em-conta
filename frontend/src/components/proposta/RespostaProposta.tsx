"use client";

import { cn } from "cn";
import { Mail } from "lucide-react";
import Link from "next/link";
import { BotoesStand } from "@/components/solicitacoes/BotoesStand";
import { JanelaResposta } from "@/components/solicitacoes/JanelaResposta";
import { buttonVariants } from "@/components/ui/button";
import { useRespostaDaProposta } from "@/hooks/useSolicitacoes";
import type { VistaProposta } from "@/types/proposta.types";

const BOTAO = "h-11 gap-2 px-5 text-base max-sm:w-full";

/** Como responder à loja. Quem pediu a proposta no site fala no chat, e o email fica como alternativa; quem a recebeu por outra via responde por email. */
export function RespostaProposta({ p, codigo }: { p: VistaProposta; codigo: string }) {
  const { semSessao, aviso, meu } = useRespostaDaProposta(codigo), entrar = p.pedido && semSessao, noSite = entrar || !!meu;
  const nota = entrar ? "Com sessão iniciada, pode falar com o stand no chat. A proposta está em Consultas, no separador Os meus pedidos." : meu?.resposta.podeDizer.includes("falar") ? "Falar com o stand abre o chat. Não é aceitar o preço." : null;
  return (
    <section className="cartao">
      <h2 className="mb-3 text-lg font-semibold">Para responder</h2>
      <p role="status" className={aviso ? "mb-4 rounded-lg border border-bom/40 bg-bom/10 p-3 font-medium" : "sr-only"}>{aviso}</p>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="wrap-anywhere"><strong className="font-semibold">{p.vendedor ?? p.loja}</strong>{p.vendedor && <span className="block text-muted-foreground">{p.loja}</span>}<span className="block text-muted-foreground">{p.contacto}</span></p>
          {noSite && <a href={p.responder} className="foco -ml-1 flex min-h-11 w-fit items-center gap-2 rounded-lg px-1 font-medium text-primary hover:underline"><Mail aria-hidden className="size-5" />Responder por email</a>}
        </div>
        <div className="flex shrink-0 sm:justify-end">
          {meu ? <BotoesStand {...meu} /> : entrar ? <Link href="/entrar" className={cn(buttonVariants(), BOTAO)}>Iniciar sessão</Link> : <a href={p.responder} className={cn(buttonVariants(), BOTAO)}><Mail aria-hidden className="size-5" />Responder por email</a>}
        </div>
      </div>
      {nota && <p className="mt-4 border-t pt-4 text-muted-foreground">{nota}</p>}
      {meu && <JanelaResposta />}
    </section>
  );
}
