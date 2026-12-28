import { Check, Copy, ExternalLink, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePropostas } from "@/hooks/useProposta";

/** As propostas que saíram desta consulta. Sem nenhuma, não ocupa espaço. */
export function ListaPropostas({ consulta }: { consulta: string }) {
  const { propostas, erro, aDesativar, desativar, copiar, copiado } = usePropostas(consulta);
  if (!propostas.length && !erro) return null;
  return (
    <div className="mt-4 border-t pt-4">
      <h3 className="font-semibold">Propostas ao cliente</h3>
      {erro && <p role="alert" className="mt-2 text-destructive">{erro}</p>}
      <ul className="mt-1 divide-y">
        {propostas.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <div className="min-w-0"><p className="wrap-anywhere"><strong className="font-semibold">{p.cliente}</strong> · <span className="tabular-nums">{p.preco}</span></p><p className="wrap-anywhere text-muted-foreground">{p.detalhe}</p></div>
            {p.aberta && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" className="h-11 gap-2 px-4 text-base" aria-label={`Copiar o link da proposta para ${p.cliente}`} onClick={() => copiar(p.codigo)}>{copiado === p.codigo ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}{copiado === p.codigo ? "Copiado" : "Copiar link"}</Button>
                <a href={`/proposta/${p.codigo}`} target="_blank" rel="noopener noreferrer" aria-label={`Ver a proposta para ${p.cliente}`} className="foco flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-primary hover:underline"><ExternalLink aria-hidden className="size-5" />Ver</a>
                <Button variant="outline" className="h-11 gap-2 px-4 text-base" aria-label={`Desativar a proposta para ${p.cliente}`} disabled={aDesativar !== null} onClick={() => desativar(p.id)}><Link2Off aria-hidden className="size-5" />{aDesativar === p.id ? "A desativar…" : "Desativar"}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
