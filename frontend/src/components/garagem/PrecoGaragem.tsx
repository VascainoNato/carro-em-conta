import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import type { VistaViatura } from "@/types/garagem.types";

const SETAS = { subiu: ArrowUp, desceu: ArrowDown, igual: Equal };

/** Quanto mudou o preço, igual na lista e no carro aberto. */
export function MudancaPreco({ mudanca: m }: { mudanca: NonNullable<VistaViatura["mudanca"]> }) {
  const Seta = SETAS[m.sentido];
  return <span className="inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums"><Seta aria-hidden className="size-4 shrink-0" />{m.texto}</span>;
}

/** O preço de mercado, no carro aberto. */
export function PrecoGaragem({ carro: c }: { carro: Pick<VistaViatura, "preco" | "mudanca"> }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">Preço de mercado</p>
      <p className={`font-heading leading-tight font-bold tracking-tight tabular-nums ${c.preco ? "text-2xl" : "text-lg text-muted-foreground"}`}>{c.preco ?? "Ainda sem preço"}</p>
      {c.mudanca && <p className="mt-0.5"><MudancaPreco mudanca={c.mudanca} /></p>}
    </>
  );
}
