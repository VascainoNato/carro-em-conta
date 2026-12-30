import { ChevronRight, CircleCheck } from "lucide-react";
import { Placa } from "@/components/base/Placa";
import { PedidoAberto } from "@/components/solicitacoes/PedidoAberto";
import { usePorAvaliar } from "@/hooks/useAtender";

/** Por cima do quadro: os pedidos de clientes que a loja aceitou e a que ainda não respondeu com uma consulta. Sem nenhum, não ocupa espaço. */
export function PedidosPorAvaliar() {
  const { linhas, aviso } = usePorAvaliar();
  return (
    <>
      <p role="status" className={aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>
      {linhas.length > 0 && (
        <section aria-labelledby="por-avaliar" className="mb-4 rounded-xl border bg-card p-4">
          <h2 id="por-avaliar" className="font-heading font-semibold">Pedidos de clientes por simular ({linhas.length})</h2>
          <ul className="-mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-1">
            {linhas.map((p) => (
              <li key={p.id} className="w-72 max-w-full shrink-0">
                <button type="button" onClick={p.abrir} className="foco flex h-full w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/60">
                  <span className="min-w-0 flex-1"><span aria-hidden className="text-xs"><Placa texto={p.marca} /></span><span className="mt-1.5 block font-semibold wrap-anywhere">{p.nome}</span><span className="block text-sm text-muted-foreground">{[p.quer, p.onde, p.quem].filter(Boolean).join(" · ")}</span></span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PedidoAberto />
    </>
  );
}
