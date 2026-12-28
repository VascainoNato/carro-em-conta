import { FileDown, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { CenaEnvio } from "@/components/cenas/CenaEnvio";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import type { PaginaPdf } from "@/types/partilha.types";

interface Props {
  aberta: boolean; fechar: () => void;
  /** Sem páginas, ainda está a ser preparado. */
  paginas: PaginaPdf[] | null; erro: string | null; tentar: () => void;
  ampliacao: number; ampliar: (() => void) | null; reduzir: (() => void) | null; descarregar: (() => void) | null;
}

/** Uma página já desenhada. O leitor de ecrã lê o texto dela, e os links dos anúncios continuam a abrir. */
function Pagina({ pagina: { tela, texto, ligacoes }, numero, total }: { pagina: PaginaPdf; numero: number; total: number }) {
  return (
    <section aria-label={`Página ${numero} de ${total}`} className="relative bg-white shadow-md">
      <p className="sr-only">{texto}</p>
      <div aria-hidden ref={(caixa) => { caixa?.replaceChildren(tela); }} className="[&>canvas]:block [&>canvas]:h-auto [&>canvas]:w-full" />
      {ligacoes.map((l) => <a key={`${l.x} ${l.y}`} href={l.url} target="_blank" rel="noopener noreferrer" aria-label="Ver o anúncio" className="foco absolute" style={{ left: `${l.x}%`, top: `${l.y}%`, width: `${l.largura}%`, height: `${l.altura}%` }} />)}
    </section>
  );
}

/** O documento dentro do site. No telemóvel ocupa o ecrã todo. */
export function JanelaPdf({ aberta, fechar, paginas, erro, tentar, ampliacao, ampliar, reduzir, descarregar }: Props) {
  const folhas = useRef<HTMLDivElement>(null), anterior = useRef(ampliacao);
  // Ao ampliar, o que estava no meio do ecrã continua no meio.
  useLayoutEffect(() => {
    const f = folhas.current, vezes = ampliacao / anterior.current;
    anterior.current = ampliacao;
    if (!f || vezes === 1) return;
    f.scrollTo((f.scrollLeft + f.clientWidth / 2) * vezes - f.clientWidth / 2, (f.scrollTop + f.clientHeight / 2) * vezes - f.clientHeight / 2);
  }, [ampliacao]);
  return (
    <Janela larga aberta={aberta} titulo="O relatório" texto="É igual ao PDF que pode descarregar." fechar={fechar}>
      <p role="status" className="sr-only">{paginas ? "O relatório está pronto." : erro ? "" : "A preparar o relatório."}</p>
      {paginas ? (
        <div ref={folhas} tabIndex={0} role="region" aria-label="Páginas do relatório" className="foco min-h-0 flex-1 overflow-auto overscroll-contain border-y bg-muted p-3 md:p-5">
          <div className="flex flex-col gap-3 md:gap-5" style={{ width: `${ampliacao * 100}%` }}>
            {paginas.map((p, i) => <Pagina key={i} pagina={p} numero={i + 1} total={paginas.length} />)}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 border-y bg-muted p-5">
          <div className="mx-auto w-full max-w-md"><CenaEnvio estado={erro ? "erro" : "a-preparar"} /></div>
          {erro ? (
            <div className="mx-auto flex w-full max-w-md flex-col gap-3">
              <p role="alert" className="text-destructive">{erro}</p>
              <Button className="h-12 gap-2 text-base" onClick={tentar}><RotateCw aria-hidden className="size-5" />Tentar novamente</Button>
            </div>
          ) : <p aria-hidden className="text-center text-muted-foreground">A preparar o relatório…</p>}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="flex items-center gap-1">
          <Button variant="outline" aria-label="Reduzir" className="size-11" disabled={!paginas || !reduzir} onClick={() => reduzir?.()}><ZoomOut aria-hidden className="size-5" /></Button>
          <span aria-live="polite" className="w-12 text-center tabular-nums sm:w-14">{ampliacao * 100}%</span>
          <Button variant="outline" aria-label="Ampliar" className="size-11" disabled={!paginas || !ampliar} onClick={() => ampliar?.()}><ZoomIn aria-hidden className="size-5" /></Button>
        </div>
        <Button className="h-11 gap-2 px-4 text-base" disabled={!descarregar} onClick={() => descarregar?.()}><FileDown aria-hidden className="size-5" />Descarregar</Button>
      </div>
    </Janela>
  );
}
