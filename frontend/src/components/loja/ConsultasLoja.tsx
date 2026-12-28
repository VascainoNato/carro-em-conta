import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Paginacao } from "@/components/base/Paginacao";
import { SeloConsulta } from "@/components/consultas/SeloConsulta";
import { Button } from "@/components/ui/button";
import { Veredicto } from "@/components/resultado/Veredicto";
import { useConsultasLoja } from "@/hooks/useEquipa";

/** O que a equipa consultou, com o nome de quem o fez. O responsável abre, mas não apaga. */
export function ConsultasLoja() {
  const { linhas, paginacao, aMudar, aCarregar, erro, repetir, de, pessoas, filtrar } = useConsultasLoja();
  return (
    <section aria-labelledby="consultas-loja" className="mt-10 scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="sobre-estrada">
          <h2 id="consultas-loja" className="scroll-mt-20 text-xl font-bold tracking-tight">Consultas da loja</h2>
          <p className="mt-1 text-muted-foreground">O que cada pessoa consultou desde que entrou na loja.</p>
        </div>
        {pessoas.length > 1 && (
          <label className="flex items-center gap-3 font-medium max-sm:w-full">De
            <select value={de} onChange={(e) => filtrar(e.target.value)} className="lista h-11 w-64 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:flex-1">
              <option value="">Toda a equipa</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      {aCarregar ? <p role="status" className="cartao text-muted-foreground">A carregar as consultas…</p>
        : erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
        : !linhas.length ? <p className="cartao text-muted-foreground">Ainda não há consultas.</p>
        : (
          <ul aria-busy={aMudar} className={`divide-y overflow-hidden rounded-xl border bg-card transition-opacity ${aMudar ? "opacity-60" : ""}`}>
            {linhas.map((c) => (
              <li key={c.id} className="group relative flex items-center gap-x-4 gap-y-2 p-4 transition-colors hover:bg-secondary/60 max-sm:flex-wrap md:px-5">
                <SeloConsulta tipo={c.tipo} className="flex max-sm:hidden" />
                <div className="min-w-0 flex-1 max-sm:basis-full">
                  <p className="text-sm text-muted-foreground"><span className="font-semibold text-primary">{c.autor}</span> · {c.nome} · {c.quando} · <span className="whitespace-nowrap">{c.numero}</span></p>
                  <h3 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere"><Link href={c.href} className="foco rounded-sm after:absolute after:inset-0">{c.titulo}</Link></h3>
                  <p className="text-muted-foreground">{c.detalhe}</p>
                </div>
                {c.veredicto && <Veredicto {...c.veredicto} compacto />}
                <p className="sm:text-right"><span className="block text-sm text-muted-foreground">{c.rotulo}</span><strong className="font-heading text-lg font-bold tabular-nums">{c.valor}</strong></p>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-primary max-sm:hidden" />
              </li>
            ))}
          </ul>
        )}
      {linhas.length > 0 && <Paginacao {...paginacao} nome="consultas da loja" inicio="consultas-loja" />}
    </section>
  );
}
