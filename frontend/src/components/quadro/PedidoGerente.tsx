import { CheckCheck, PenLine } from "lucide-react";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { Mudancas } from "@/components/quadro/Mudancas";
import type { VistaMudanca } from "@/types/processo.types";

export interface VistaPedido { quem: string; pontos: VistaMudanca[]; mensagem: string | null; aceitar: (() => void) | null; ajustar: (() => void) | null }
/** O que o gerente pediu para alterar, e as respostas possíveis. Quem não fez a consulta só lê. */
export function PedidoGerente({ pedido: p, desativado }: { pedido: VistaPedido; desativado: boolean }) {
  return (
    <section aria-label="Alterações pedidas" className="mt-4 rounded-xl border-2 border-sol bg-sol/10 p-4">
      <h3 className="font-heading text-lg font-bold">{p.quem} pediu para alterar</h3>
      <div className="mt-2 flex flex-col gap-2">
        {p.pontos.length > 0 && <Mudancas mudancas={p.pontos} />}
        {p.mensagem && <p className="wrap-anywhere whitespace-pre-line">{p.mensagem}</p>}
      </div>
      {(p.aceitar || p.ajustar) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {p.aceitar && <PlacaAcao largo tom="bom" icone={<CheckCheck aria-hidden />} desativado={desativado} aoCarregar={p.aceitar}>Aceitar alterações</PlacaAcao>}
          {p.ajustar && <PlacaAcao largo vazado={p.aceitar !== null} icone={<PenLine aria-hidden />} desativado={desativado} aoCarregar={p.ajustar}>Ajustar e responder</PlacaAcao>}
        </div>
      )}
    </section>
  );
}
