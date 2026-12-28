import type { VistaMudanca } from "@/types/processo.types";

/** Cada ponto com o valor de antes e o de depois. Os que são só texto mostram o texto. */
export const Mudancas = ({ mudancas }: { mudancas: VistaMudanca[] }) => (
  <ul className="flex flex-col gap-1 text-muted-foreground">
    {mudancas.map((m) => <li key={m.rotulo} className="wrap-anywhere">{m.rotulo}: {m.antes !== null && <><span className="tabular-nums">{m.antes}</span> → </>}<strong className="font-semibold text-foreground tabular-nums">{m.depois}</strong></li>)}
  </ul>
);
