import { Veredicto } from "@/components/resultado/Veredicto";
import type { VistaPreco } from "@/types/processo.types";

/** O que cada preço dá à loja: o lucro, a distância ao mercado e a resposta. Num intervalo, os dois extremos. */
export function APreco({ precos }: { precos: VistaPreco[] | null }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {precos && (
        <ul aria-label="A este preço" className={`grid gap-3 ${precos.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {precos.map((p) => (
            <li key={p.preco} className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-secondary p-4">
              <p className="font-heading font-bold tabular-nums">A {p.preco}</p>
              {p.lucro !== null && <p>Lucro previsto: <strong className="font-semibold tabular-nums">{p.lucro}</strong></p>}
              {p.mercado && <p className="text-sm text-muted-foreground">{p.mercado}</p>}
              {p.veredicto && <Veredicto {...p.veredicto} compacto />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
