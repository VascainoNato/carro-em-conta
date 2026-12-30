import { ExternalLink } from "lucide-react";
import { Seletor } from "@/components/campos/Seletor";
import { GraficoLinha } from "@/components/graficos/GraficoLinha";
import { Button } from "@/components/ui/button";
import { useAnunciosDoAviso } from "@/hooks/useZona";

/** A evolução de um aviso e os anúncios novos, abertos por baixo dele. */
export function AnunciosAviso({ id, nome }: { id: string; nome: string }) {
  const { evolucao: e, grafico, graficos, verGrafico, carros, restantes, erro, repetir, fechar } = useAnunciosDoAviso(id);
  return (
    <section aria-label={`Evolução e anúncios novos: ${nome}`} className="border-t p-4 sm:col-span-full md:px-5">
      {e && (
        <div className="mb-5 flex flex-col gap-4 border-b pb-5">
          <div className="sm:max-w-xs"><Seletor nome="grafico-aviso" legenda="O que quer ver na evolução" opcoes={graficos} valor={grafico} mudar={verGrafico} /></div>
          {e.linha && <GraficoLinha titulo={e.titulo} linha={e.linha} colunas={e.colunas} />}
          {e.nota && <p className="text-sm text-muted-foreground">{e.nota}</p>}
        </div>
      )}
      {carros && carros.length > 0 && <h4 className="mb-2 font-heading text-lg font-semibold">Anúncios novos</h4>}
      {erro ? <div role="alert" className="flex flex-col items-start gap-3"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
        : !carros ? <p role="status" className="text-muted-foreground">A carregar…</p>
        : !carros.length ? <p className="text-muted-foreground">Não apareceram anúncios novos nos últimos 7 dias.</p> : (
          <ul className="divide-y">
            {carros.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-4 py-2 first:pt-0">
                <div className="min-w-0"><p className="font-semibold tabular-nums">{c.preco}</p><p className="text-sm text-muted-foreground">{[c.versao, c.ano, c.km].filter((t) => t !== "—").join(" · ")}</p></div>
                {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="foco flex min-h-11 shrink-0 items-center gap-2 rounded-sm font-medium text-primary hover:underline">Ver anúncio<ExternalLink aria-hidden className="size-4" /></a>}
              </li>
            ))}
          </ul>
        )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{restantes > 0 && `Mostramos os ${carros?.length} mais recentes.`}</p>
        <Button variant="outline" className="h-11 px-4 text-base" onClick={fechar}>Fechar</Button>
      </div>
    </section>
  );
}
