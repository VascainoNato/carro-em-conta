import { CircleCheck, Columns3Cog, RotateCw } from "lucide-react";
import { useState } from "react";
import { EscolhaPessoa } from "@/components/loja/EscolhaPessoa";
import { CartaoProcesso } from "@/components/quadro/CartaoProcesso";
import { EditarColunas } from "@/components/quadro/EditarColunas";
import { JanelaProcesso } from "@/components/quadro/JanelaProcesso";
import { Button } from "@/components/ui/button";
import { useDeslizar } from "@/hooks/useDeslizar";
import { useEditarColunas } from "@/hooks/useEditarColunas";
import { useQuadro } from "@/hooks/useQuadro";
import { formatarNumero } from "@/lib/formatar";

const LISTA = "lista h-11 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
type Dados = ReturnType<typeof useQuadro>;

function ColunaQuadro({ coluna: c, visivel, quadro: q }: { coluna: Dados["colunas"][number]; /** No telemóvel. */ visivel: boolean; quadro: Dados }) {
  const [porCima, setPorCima] = useState(false), id = `coluna-${c.id}`;
  return (
    <section aria-labelledby={id} aria-busy={c.aMudar}
      onDragOver={(e) => { if (c.aceita) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setPorCima(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPorCima(false); }}
      onDrop={(e) => { e.preventDefault(); setPorCima(false); c.largar(); }}
      className={`flex shrink-0 flex-col rounded-xl border bg-muted/70 transition max-lg:w-full lg:h-full lg:w-72 ${visivel ? "" : "max-lg:hidden"} ${c.aceita ? `border-primary border-dashed ${porCima ? "bg-secondary ring-3 ring-primary/40" : ""}` : c.aceita === false ? "opacity-50" : ""}`}>
      <h2 id={id} className="flex items-center justify-between gap-3 px-4 py-3 font-heading font-semibold"><span>{c.nome}</span><span className="rounded-full bg-card px-2.5 py-0.5 font-sans text-sm font-semibold text-muted-foreground tabular-nums">{formatarNumero(c.total)}</span></h2>
      <div className="flex min-h-32 flex-1 flex-col gap-3 px-3 pb-3 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
        {c.aCarregar ? <div role="status" className="flex flex-col gap-3"><span className="sr-only">A carregar {c.nome}…</span>{[0, 1].map((i) => <span key={i} aria-hidden className="h-36 rounded-xl bg-card motion-safe:animate-pulse" />)}</div>
          : c.erro ? <div role="alert" className="flex flex-col items-start gap-3 rounded-xl bg-card p-4"><p>{c.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={c.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
          : !c.cartoes.length ? <p className="px-1 py-4 text-sm text-muted-foreground">{c.vazia}</p>
          : <ul className="flex flex-col gap-3">{c.cartoes.map((x) => <CartaoProcesso key={x.id} cartao={x} comAutor={q.decide} ocupado={q.ocupado} agir={x.agir} pegar={x.pegar} largar={q.largarFora} />)}</ul>}
        {c.mais && <Button variant="outline" className="h-11 text-base" onClick={c.mais} disabled={c.aMudar}>{c.aMudar ? "A carregar…" : "Ver mais"}</Button>}
      </div>
    </section>
  );
}

/** O percurso das consultas da loja, da pesquisa ao negócio. No telemóvel vê-se uma coluna de cada vez. */
export function Quadro() {
  const q = useQuadro(), editor = useEditarColunas(), { aDeslizar, gestos } = useDeslizar(304);
  return (
    <section aria-labelledby="quadro" className="flex flex-col lg:min-h-0 lg:flex-1">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="sobre-estrada">
          <h1 id="quadro" className="text-3xl font-bold tracking-tight max-sm:text-2xl">Quadro</h1>
          <p className="mt-1 text-muted-foreground">{q.decide ? "As consultas da loja, da pesquisa ao negócio." : "As suas consultas, da pesquisa ao negócio."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
          <EscolhaPessoa pessoa={q.pessoa} dias={q.dias} filtrar={q.filtrar} legenda="Período da primeira e da última coluna" />
          {q.edita && <Button variant="outline" className="h-11 gap-2 px-4 text-base max-sm:w-full" disabled={!editor.pronto} onClick={editor.abrir}><Columns3Cog aria-hidden />Personalizar colunas</Button>}
        </div>
      </div>
      <p role="status" className={q.aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{q.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{q.aviso}</p>
      {q.erro && <p role="alert" className="mb-4 text-destructive">{q.erro}</p>}
      {q.semColunas && <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{q.semColunas}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={q.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>}
      {q.colunas.length > 0 && <div className="mb-4 flex flex-col gap-1.5 lg:hidden">
        <label htmlFor="quadro-coluna" className="font-medium">Coluna</label>
        <select id="quadro-coluna" value={q.aVer} onChange={(e) => q.verColuna(e.target.value)} className={`${LISTA} w-full`}>{q.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome} ({formatarNumero(c.total)})</option>)}</select>
      </div>}
      {/* As colunas não cabem lado a lado: o quadro desliza por dentro, e a página não. No computador cabe na altura do ecrã, para a barra estar sempre à vista. */}
      <div role="group" aria-label="Colunas do quadro" aria-busy={q.aCarregar} tabIndex={0} {...gestos} className={`foco flex items-stretch gap-4 rounded-xl lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-x-auto lg:px-2 lg:pb-3 ${aDeslizar ? "lg:cursor-grabbing lg:select-none lg:*:pointer-events-none" : "lg:cursor-grab"}`}>
        {q.aCarregar && <><span role="status" className="sr-only">A carregar o quadro…</span>{[0, 1, 2, 3].map((i) => <span key={i} aria-hidden className={`h-80 shrink-0 rounded-xl border bg-muted/70 motion-safe:animate-pulse max-lg:w-full lg:h-full lg:w-72 ${i ? "max-lg:hidden" : ""}`} />)}</>}
        {q.colunas.map((c) => <ColunaQuadro key={c.id} coluna={c} visivel={c.id === q.aVer} quadro={q} />)}
      </div>
      <JanelaProcesso />
      {q.edita && <EditarColunas dados={editor} />}
    </section>
  );
}
