import { Link2, Link2Off } from "lucide-react";
import { Paginacao } from "@/components/base/Paginacao";
import { Button } from "@/components/ui/button";
import { useLinks } from "@/hooks/useLinks";

/** Os links que ainda abrem, para a pessoa os poder desativar. Sem links, não ocupa espaço. */
export function LinksPartilhados() {
  const { links, paginacao, aMudar, erro, aDesativar, desativar } = useLinks();
  if (!links.length && !erro) return null;
  return (
    <section aria-labelledby="links" className="mt-10">
      <h2 id="links" className="sobre-estrada w-fit scroll-mt-20 text-xl font-bold tracking-tight">Links partilhados</h2>
      <p className="mt-1 mb-4 text-muted-foreground">Quem tiver um destes links vê o resultado. Depois de o desativar, deixa de funcionar.</p>
      {erro && <p role="alert" className="mb-4 text-destructive">{erro}</p>}
      {links.length > 0 && (
        <ul aria-busy={aMudar} className={`divide-y overflow-hidden rounded-xl border bg-card transition-opacity ${aMudar ? "opacity-60" : ""}`}>
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-4 p-4 max-sm:flex-wrap md:px-5">
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary max-sm:hidden"><Link2 className="size-5" /></span>
              <div className="min-w-0 flex-1 max-sm:basis-full"><h3 className="font-semibold wrap-anywhere">{l.titulo}</h3><p className="text-muted-foreground">{l.detalhe}</p></div>
              <Button variant="outline" className="h-11 gap-2 px-4 text-base" onClick={() => desativar(l.id)} disabled={aDesativar !== null} aria-label={`Desativar o link: ${l.titulo}`}><Link2Off aria-hidden className="size-5" />{aDesativar === l.id ? "A desativar…" : "Desativar"}</Button>
            </li>
          ))}
        </ul>
      )}
      <Paginacao {...paginacao} nome="links partilhados" inicio="links" />
    </section>
  );
}
