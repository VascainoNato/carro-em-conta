import { Mail } from "lucide-react";
import type { VistaPedido } from "@/types/pedido.types";

/** Diz a que pedido esta consulta responde, ou de que pedido é uma simulação. */
export function AvisoCliente({ cliente: c, simulacao, erro }: { cliente: VistaPedido | null; /** A loja ainda não respondeu com ela. */ simulacao: boolean; erro: string | null }) {
  if (erro) return <p role="alert" className="mb-6 rounded-xl border border-atencao/60 bg-atencao/10 p-4">Esta consulta não ficou ligada ao pedido do cliente. {erro}</p>;
  if (!c) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border bg-card p-4">
      <Mail aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="min-w-0">
        <p>{simulacao && <span className="mr-2 rounded-md bg-secondary px-2 py-0.5 text-sm font-semibold text-primary">Simulação</span>}<strong className="font-semibold">Pedido de {c.cliente ?? "um cliente"}, de {c.onde}.</strong> {c.quer} {c.nome}.</p>
        {simulacao && <p className="mt-1 text-sm text-muted-foreground">Só a loja a vê. O cliente não é avisado enquanto não decidir responder com ela.</p>}
      </div>
    </div>
  );
}
