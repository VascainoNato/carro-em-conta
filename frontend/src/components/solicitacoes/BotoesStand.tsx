import { cn } from "cn";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { pedirResposta } from "@/stores/solicitacao.store";
import { enderecoConversa } from "@/hooks/useChat";
import type { Operacao } from "@/types/simulacao.types";
import type { RespostaCliente, VistaResposta } from "@/types/solicitacao.types";

const BOTAO = "h-11 px-4 text-base";
export const NOMES_RESPOSTA: Record<RespostaCliente, string> = { falar: "Falar com o stand", recusar: "Não tenho interesse", confirmar: "Confirmar o negócio", "ainda-nao": "Ainda não" };

/** O que a pessoa pode ver e responder a um stand, na fase em que ele está. Nada muda sem passar pela janela de confirmação. */
export function BotoesStand({ resposta: r, solicitacao, nome, operacao }: { resposta: VistaResposta; solicitacao: string; /** O veículo. */ nome: string; operacao: Operacao }) {
  // Com a conversa aberta, deixar de ter interesse é raro: fica mais discreto.
  const estilo = (x: RespostaCliente) => (x === "falar" || x === "confirmar" ? "default" as const : "discreto" as const);
  if (!r.proposta && !r.conversa && !r.podeDizer.length) return null;
  return (
    <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:flex-col">
      {r.podeDizer.map((x) => <Button key={x} variant={estilo(x)} className={`${BOTAO} ${x === "recusar" || x === "ainda-nao" ? "order-3" : ""}`} onClick={() => pedirResposta({ solicitacao, nome, operacao, atendimento: r.id, stand: r.stand, resposta: x })}>{NOMES_RESPOSTA[x]}</Button>)}
      {r.conversa && <Link href={enderecoConversa(r.conversa)} className={cn(buttonVariants({ variant: r.podeDizer.includes("confirmar") ? "outline" : "default", className: `${BOTAO} order-1` }))}>Abrir a conversa</Link>}
      {r.proposta && <Link href={r.proposta.href} className={cn(buttonVariants({ variant: "outline", className: `${BOTAO} order-2` }))}>Ver a proposta</Link>}
    </div>
  );
}
