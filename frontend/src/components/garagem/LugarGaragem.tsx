import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { Carro } from "@/components/cenas/Carro";
import type { Tom } from "@/types/ecra.types";
import type { VistaViatura } from "@/types/garagem.types";

const PLACAS: Record<Tom, string> = { bom: "bg-bom-forte text-white", atencao: "bg-sol text-marinho", mau: "bg-white text-destructive ring-2 ring-mau ring-inset" };
const SETAS = { subiu: ArrowUp, desceu: ArrowDown, igual: Equal };

/** O preço de mercado e quanto mudou, iguais no cartão e no carro aberto. */
export function PrecoGaragem({ carro: c }: { carro: Pick<VistaViatura, "preco" | "mudanca"> }) {
  const Seta = c.mudanca && SETAS[c.mudanca.sentido];
  return (
    <>
      <p className="text-sm text-muted-foreground">Preço de mercado</p>
      <p className={`font-heading leading-tight font-bold tracking-tight tabular-nums ${c.preco ? "text-2xl" : "text-lg text-muted-foreground"}`}>{c.preco ?? "Ainda sem preço"}</p>
      {c.mudanca && Seta && <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground tabular-nums"><Seta aria-hidden className="size-4 shrink-0" />{c.mudanca.texto}</p>}
    </>
  );
}

/** Um lugar da garagem com o carro estacionado. Todo o cartão abre o carro. */
export function LugarGaragem({ carro: c, abrir }: { carro: VistaViatura; abrir: () => void }) {
  return (
    <li className="group relative grid grid-cols-[6.5rem_minmax(0,1fr)] overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md has-focus-visible:ring-3 has-focus-visible:ring-ring sm:grid-cols-1 sm:grid-rows-[auto_1fr]">
      <span aria-hidden className="relative flex items-end justify-center bg-marinho px-2.5 pb-3 sm:h-32 sm:px-0">
        <span className="absolute inset-x-0 bottom-0 h-7 border-t border-white/10 bg-[#1b3558]" />
        <span className="absolute inset-y-0 bottom-0 left-[14%] hidden w-1 bg-white/25 sm:block" /><span className="absolute inset-y-0 right-[14%] hidden w-1 bg-white/25 sm:block" />
        <span className="relative block w-full sm:w-40"><Carro /></span>
      </span>
      <div className="flex min-w-0 flex-col p-4">
        <h2 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere"><button type="button" onClick={abrir} className="cursor-pointer text-left outline-none after:absolute after:inset-0">{c.titulo}</button></h2>
        <p className="text-muted-foreground max-sm:text-sm">{c.detalhe}</p>
        <div className="mt-3 sm:mt-auto sm:pt-4"><PrecoGaragem carro={c} /></div>
        {c.parado && <p className={`mt-3 w-fit rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums ${PLACAS[c.parado.tom]}`}>{c.parado.texto}</p>}
      </div>
    </li>
  );
}
