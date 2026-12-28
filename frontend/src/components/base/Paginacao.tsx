import { useId } from "react";
import { PlacaSeta } from "@/components/base/PlacaSeta";
import { formatarNumero } from "@/lib/formatar";
import { paginasAVista, POR_PAGINA, type VistaPaginas } from "@/lib/paginas";

interface Props extends VistaPaginas {
  /** O que se está a ver, para quem usa leitor de ecrã: "consultas", "links partilhados"… */ nome: string;
  /** O id do título da lista: ao mudar de página, volta-se ao princípio dela. */ inicio?: string;
}

/** Quem está no fundo da lista vê logo as primeiras linhas da página nova. */
function subir(inicio?: string) {
  const alvo = inicio ? document.getElementById(inicio) : null;
  if (alvo && alvo.getBoundingClientRect().top < 72) alvo.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** As páginas de uma lista e o semáforo que diz quantas linhas se veem. */
export function Paginacao({ nome, inicio, pagina, paginas, total, porPagina, mudarPagina, mudarPorPagina }: Props) {
  const grupo = useId();
  if (total <= POR_PAGINA[0]) return null;

  const ir = (p: number) => { mudarPagina(p); subir(inicio); };
  return (
    <div className="@container mt-4">
      <div className="grid items-center gap-x-6 gap-y-3 rounded-xl border bg-card px-4 py-2.5 @lg:grid-cols-[1fr_auto] @5xl:grid-cols-[1fr_auto_1fr]">
        <p role="status" className="justify-self-center text-sm text-muted-foreground tabular-nums @lg:justify-self-start"><strong className="font-semibold text-foreground">{formatarNumero((pagina - 1) * porPagina + 1)} a {formatarNumero(Math.min(total, pagina * porPagina))}</strong> de {formatarNumero(total)}</p>
        {paginas > 1 && (
          <nav aria-label={`Páginas: ${nome}`} className="-order-1 col-span-full flex items-center justify-between gap-2 border-b pb-2.5 @2xl:justify-center @5xl:order-none @5xl:col-span-1 @5xl:border-0 @5xl:pb-0">
            <PlacaSeta sentido="tras" texto="Anterior" desativado={pagina <= 1} aoCarregar={() => ir(pagina - 1)} />
            <ol className="hidden items-center @2xl:flex">
              {paginasAVista(pagina, paginas).map((p, i) => (
                <li key={p ?? `r${i}`} className="flex size-11 items-center justify-center">
                  {p === null ? <span aria-hidden className="text-muted-foreground">…</span> : (
                    <button type="button" aria-label={`Página ${p}`} aria-current={p === pagina ? "page" : undefined} onClick={() => { if (p !== pagina) ir(p); }} className="group flex size-11 cursor-pointer items-center justify-center rounded-lg outline-none">
                      <span className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-1 font-heading font-bold tabular-nums transition-colors group-hover:bg-secondary group-focus-visible:ring-3 group-focus-visible:ring-ring group-aria-[current=page]:bg-primary/10 group-aria-[current=page]:text-primary group-aria-[current=page]:inset-ring-2 group-aria-[current=page]:inset-ring-primary ${p > 999 ? "text-xs" : "text-sm"}`}>{p}</span>
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <p className="text-sm text-muted-foreground tabular-nums @2xl:hidden">Página <strong className="font-semibold text-foreground">{formatarNumero(pagina)}</strong> de {formatarNumero(paginas)}</p>
            <PlacaSeta sentido="frente" texto="Seguinte" desativado={pagina >= paginas} aoCarregar={() => ir(pagina + 1)} />
          </nav>
        )}
        <fieldset className={`flex min-w-0 items-center gap-2.5 justify-self-center @lg:justify-self-end ${paginas > 1 ? "" : "@5xl:col-start-3"}`}>
          <legend className="float-left contents text-sm text-muted-foreground">Itens por página</legend>
          <div className="semaforo">
            {POR_PAGINA.map((n) => (
              <label key={n} className="semaforo-luz">
                <input type="radio" name={grupo} className="sr-only" aria-label={`${n} por página`} checked={porPagina === n} onChange={() => { mudarPorPagina(n); subir(inicio); }} />
                <span aria-hidden>{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
