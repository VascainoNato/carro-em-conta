import { RotateCcw, RotateCw } from "lucide-react";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { Paginacao } from "@/components/base/Paginacao";
import { Button } from "@/components/ui/button";
import type { useCanceladas } from "@/hooks/useGerirConsulta";

/** As consultas canceladas: sem preços e sem abrir, só para se reativarem. */
export function ConsultasCanceladas({ linhas, paginacao, aMudar, aCarregar, erro, repetir, reativar, aReativar, erroReativar }: ReturnType<typeof useCanceladas>) {
  if (aCarregar) return <p role="status" className="cartao text-muted-foreground">A carregar as consultas canceladas…</p>;
  if (erro) return <div role="alert" className="cartao flex flex-col items-start gap-4"><p>Não foi possível carregar as consultas canceladas. {erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>;
  if (!linhas.length) return <p className="cartao text-muted-foreground">Não tem consultas canceladas. As que cancelar ficam aqui, e pode reativá-las quando quiser.</p>;
  return (
    <>
      {erroReativar && <p role="alert" className="mb-4 text-destructive">{erroReativar}</p>}
      <ul key={paginacao.pagina} aria-busy={aMudar} className={`painel-lista divide-y overflow-hidden rounded-xl border bg-card transition-opacity ${aMudar ? "opacity-60" : ""}`}>
        {linhas.map((c) => (
          <li key={c.id} className="flex items-center gap-4 p-4 max-sm:flex-wrap md:px-5">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground max-sm:hidden"><IconeConsulta tipo={c.tipo} className="size-5" /></span>
            <div className="min-w-0 flex-1 max-sm:basis-full">
              <p className="text-sm text-muted-foreground"><span className="font-semibold">{c.nome}</span> · <span className="whitespace-nowrap">{c.numero}</span></p>
              <h3 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{c.titulo}</h3>
              <p className="text-muted-foreground">{c.carro && `${c.carro} · `}{c.detalhe}</p>
            </div>
            <Button variant="outline" className="h-11 gap-2 px-4 text-base" onClick={() => reativar(c.id)} disabled={aReativar !== null} aria-label={`Reativar: ${c.titulo}, ${c.numero}`}><RotateCcw aria-hidden className="size-5" />{aReativar === c.id ? "A reativar…" : "Reativar"}</Button>
          </li>
        ))}
      </ul>
      <Paginacao {...paginacao} nome="consultas canceladas" inicio="consultas" />
    </>
  );
}
