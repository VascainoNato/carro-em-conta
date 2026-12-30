import { cn } from "cn";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSimulacao } from "@/hooks/useAtender";
import type { PedidoAberto } from "@/types/pedido.types";

const BOTAO = "h-11 px-5 text-base";

/** Por cima do resultado de uma simulação: a loja decide se responde ao cliente com ela. Depois de a usar, o percurso na loja fica no lugar disto. */
export function UsarSimulacao({ pedido, consulta }: { pedido: PedidoAberto | null; consulta: string }) {
  const s = useSimulacao(pedido, consulta);
  if (!s) return null;
  const voltar = <Link href={s.voltar} className={cn(buttonVariants({ variant: "outline", className: BOTAO }))}>Abrir o pedido</Link>;
  if (s.adiada) return (
    <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 md:p-5">
      <p className="flex min-w-0 items-start gap-3"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />Simulação guardada no pedido e em Consultas.</p>
      <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:flex-col">{voltar}<Button className={BOTAO} onClick={s.retomar}>Responder com esta</Button></div>
    </div>
  );
  return (
    <section aria-labelledby="usar-simulacao" className="mb-6 rounded-xl border-2 border-primary bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-prose">
          <h2 id="usar-simulacao" className="text-lg font-bold tracking-tight">Quer responder com esta consulta?</h2>
          <p className="mt-1 text-muted-foreground">{s.porAceitar ? "Ao usá-la, a sua loja aceita o pedido e o cliente é avisado." : "Ao usá-la, o cliente fica a saber que está a avaliar o pedido."} Estes valores não lhe são enviados.</p>
        </div>
        <div className="flex gap-3 max-sm:w-full max-sm:flex-col-reverse">
          <Button variant="discreto" className={BOTAO} onClick={s.adiar} disabled={s.aEnviar}>Agora não</Button>
          <Button className={BOTAO} onClick={s.usar} disabled={s.aEnviar}>{s.aEnviar ? "A guardar…" : "Usar esta consulta"}</Button>
        </div>
      </div>
      {s.erro && <p role="alert" className="mt-3 text-destructive">{s.erro}</p>}
    </section>
  );
}
